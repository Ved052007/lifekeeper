import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { snapshot } from './phase-zero-local.mjs';

const { project, output, require } = snapshot(process.argv[2]);
const ts = require('typescript');
const manifest = JSON.parse(readFileSync(`${project}-snapshot.json`, 'utf8'));
const files = Object.keys(manifest.files);
const code = Object.fromEntries(files.filter(file => /\.[cm]?[jt]sx?$/.test(file) || file.endsWith('migration.sql'))
  .map(file => [file, readFileSync(path.join(project, file), 'utf8')]));
const matches = (value, pattern) => [...value.matchAll(pattern)].map(match => match[1]);
const distinct = items => [...new Set(items)].sort();
const tests = files.filter(file => /(^tests\/|\.(spec|test)\.)/.test(file) && code[file]);
const migrations = files.filter(file => file.endsWith('migration.sql'));
const missing = 'UNVERIFIED from this entry alone';
const evidence = (source, patterns) => patterns.filter(([, pattern]) => pattern.test(source)).map(([label]) => label);
const guard = [
  ['record session', /\brequireRecordUser\s*\(/], ['Clerk session', /\b(?:getAuth|auth|getCurrentUser)\s*\(/],
  ['API key middleware', /\b(?:withAuth|withApiAuth|authenticateRequest|validateApiKey|extractApiKey)\b/],
  ['platform allowlist', /\b(?:isPlatformAdmin|isPlatformAdminId|requirePlatformAdmin)\s*\(/],
  ['cron or internal credential', /\b(?:CRON_SECRET|internalApiKey)\b/], ['signed webhook', /\b(?:constructEvent|verifyGitHubSignature|wh\.verify|signingKey)\b/],
  ['public share token', /\b(?:shareToken|isShareActive)\b/],
];
const role = [
  ['native record write gate', /requireRecordUser\(true\)/], ['platform allowlist', /(?:isPlatformAdmin|requirePlatformAdmin)\s*\(/],
  ['workspace role check', /\b(?:canAccessDocument|canAccessOrganization|OWNER|VIEWER|ADMIN)\b/],
];
const ownership = [
  ['organization scope reference', /\borganizationId\b/], ['workspace document policy', /\bcanAccessDocument\b/],
  ['account scope reference', /\b(?:uploadedById|ownerId|userId|clerkId)\b/], ['active row filter', /deletedAt\s*:\s*null/],
];
const caching = [['HTTP cache headers', /cache-control/i], ['application cache reference', /\b(?:cache|redis|unstable_cache|revalidatePath|revalidateTag)\b/i]];
const effects = [
  ['object storage', /\b(?:supabaseAdmin|downloadFileWithFallback|uploadToLocal|storageUrl)\b/],
  ['job dispatch', /\b(?:inngest\.send|sendInboxRun|createFunction)\b/], ['billing provider', /\b(?:stripe|Stripe)\b/],
  ['external fetch', /\bfetch\s*\(/], ['AI or vector provider', /\b(?:openai|pinecone|gemini|generateText|streamText|embed)\b/i],
  ['notifications', /\b(?:sendReminder|sendEmail|sendNotification|notificationService)\b/],
];

function details(source) {
  return {
    actor: evidence(source, guard), role: evidence(source, role), tenant: /organizationId/.test(source) ? 'organizationId referenced' : missing,
    ownership: evidence(source, ownership), mutations: distinct(matches(source, /\.(createMany|create|updateMany|update|upsert|deleteMany|delete|\$executeRaw)\s*(?:\(|`)/g)),
    cache: evidence(source, caching), externalSideEffect: evidence(source, effects),
  };
}

function methodNames(file, source) {
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const http = /^(GET|HEAD|POST|PUT|PATCH|DELETE|OPTIONS)$/;
  const names = [];
  for (const node of ast.statements) {
    if (ts.isExportDeclaration(node) && node.exportClause && ts.isNamedExports(node.exportClause)) {
      names.push(...node.exportClause.elements.map(element => element.name.text));
    }
    if (!node.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword)) continue;
    if (ts.isFunctionDeclaration(node) && node.name) names.push(node.name.text);
    if (ts.isVariableStatement(node)) {
      for (const declaration of node.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name)) names.push(declaration.name.text);
        if (ts.isObjectBindingPattern(declaration.name)) names.push(...declaration.name.elements.map(element => element.name.getText(ast)));
      }
    }
  }
  return distinct(names.filter(name => http.test(name)));
}

const routeFiles = files.filter(file => /^src\/app\/.*\/(route|page)\.[jt]sx?$/.test(file) || /^src\/app\/page\.[jt]sx?$/.test(file));
const routes = routeFiles.map(file => {
  const route = '/' + file.slice('src/app/'.length).split('/').slice(0, -1).filter(part => !part.startsWith('(')).join('/');
  const isPage = /\/page\./.test(file);
  return { route, file, kind: isPage ? 'page' : 'route handler', methods: isPage ? ['GET'] : methodNames(file, code[file]),
    ...details(code[file]), testCandidates: route === '/' ? [] : tests.filter(test => code[test].includes(route) || code[test].includes(file.replace('src/', '@/').replace(/\.[jt]sx?$/, ''))) };
});

const externalCandidate = /^\/api\/(?:inngest$|uploadthing$|webhooks\/|v1\/(?:cron\/|webhooks\/|shared\/|health(?:\/|$)))/;
const workerCandidates = files.filter(file => /^src\/lib\/inngest\/functions\//.test(file) && /\.createFunction\(/.test(code[file] ?? ''));
const registry = code['src/lib/inngest/functions/index.ts'];
const workers = workerCandidates.map(file => ({ file, name: matches(code[file], /export const (\w+) = inngest\.createFunction/g)[0],
  events: matches(code[file], /\bevent:\s*['"]([^'"]+)['"]/g), cron: matches(code[file], /\bcron:\s*['"]([^'"]+)['"]/g),
  ...details(code[file]) })).map(worker => ({ ...worker, registryReference: Boolean(worker.name && registry.includes(worker.name)) }));

const schema = readFileSync(path.join(project, 'prisma', 'schema.prisma'), 'utf8');
const models = [...schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)].map(([, model, definition]) => {
  const table = definition.match(/@@map\("([^"]+)"\)/)?.[1] ?? model;
  const delegate = model[0].toLowerCase() + model.slice(1);
  const calls = Object.keys(code).filter(file => /^src\//.test(file));
  const mentionedIn = operation => calls.filter(file => new RegExp(`\\.${delegate}\\s*\\.\\s*(?:${operation})\\s*\\(`).test(code[file]));
  const sqlReferences = migrations.filter(file => new RegExp(`(?:"${table}"|\\b${table}\\b)`, 'i').test(code[file]));
  return { model, table, sqlReferences, readers: mentionedIn('find\\w*|count|aggregate|groupBy'), writers: mentionedIn('create\\w*|update\\w*|upsert|delete\\w*') };
});
const sqlOnlyTables = distinct(migrations.flatMap(file => matches(code[file], /CREATE TABLE\s+(?:IF NOT EXISTS\s+)?(?:"?\w+"?\.)?"?([a-zA-Z_][\w]*)/gi)))
  .filter(table => !models.some(model => model.table === table));

const inventory = { revision: manifest.head, staged: manifest.staged, unstaged: manifest.unstaged,
  boundary: 'Static candidates by module. Empty fields require manual tracing. Delegate and literal matches can miss wrappers, dynamic imports, raw SQL, routes built at runtime, relation access and indirect test coverage.',
  routes, external: routes.filter(entry => externalCandidate.test(entry.route)), workers, models, sqlOnlyTables };
writeFileSync(path.join(output, 'inventory.json'), JSON.stringify(inventory, null, 2));
console.log(`${routes.filter(route => route.kind === 'route handler').length} route modules, ${routes.filter(route => route.kind === 'page').length} page modules, ${workers.length} queue workers, ${models.length} models, ${migrations.length} migrations`);
