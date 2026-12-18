// Run from the repository root. Only committed files are exported.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const root = mkdtempSync(join(tmpdir(), 'lifekeeper-worker-'))
const dir = join(root, 'app')
mkdirSync(dir)
const archive = join(root, 'source.tar')
const revision = execFileSync('git', ['rev-parse', 'HEAD'], {encoding:'utf8'}).trim()
execFileSync('git', ['archive', '--format=tar', '--output', archive, revision, 'package.json', 'package-lock.json', 'tsconfig.json', 'prisma', 'src/lib', 'src/types', 'src/documents.ts'])
execFileSync('tar', ['-xf', archive, '-C', dir])
const read = file => readFileSync(join(dir, file), 'utf8')
const write = (file, value) => writeFileSync(join(dir, file), value)
const ts = JSON.parse(read('tsconfig.json'))
ts.include = ['next-env.d.ts', 'src/app/**/*.js', 'src/types/**/*.d.ts', '.next/types/**/*.ts']
write('tsconfig.json', JSON.stringify(ts, null, 2))
const clientPath = 'src/lib/inngest/client.ts'
const client = read(clientPath)
const id = "id: 'lifekeeper',"
if (!client.includes(id)) throw new Error('Review the Inngest client before deploying')
write(clientPath, client.replace(id, id + " isDev: false, env: 'lifekeeper-staging',"))
mkdirSync(join(dir, 'src/app/api/inngest'), {recursive: true})
write('src/app/api/inngest/route.js', readFileSync(new URL('./staging-worker/route.txt', import.meta.url)))
write('next.config.mjs', readFileSync(new URL('./staging-worker/next-config.txt', import.meta.url)))
write('.vercelignore', '.env*\n.vercel\n.git\n')
console.log(dir)
