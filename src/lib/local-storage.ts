import { promises as fs } from 'fs';
import path from 'path';
import { nanoid } from 'nanoid';
import { validStorageOrganization, workspaceObjectKey } from '@/lib/storage/object-key';

export interface LocalUploadResult {
  success: boolean;
  path?: string;
  url?: string;
  error?: string;
}

const PRIVATE_UPLOADS_ROOT = path.resolve(process.cwd(), '.local-uploads');
const LEGACY_PUBLIC_UPLOADS_ROOT = path.resolve(process.cwd(), 'public', 'uploads');

function sanitizeSegment(input: string): string {
  return (input || 'default').replace(/[^a-zA-Z0-9._-]/g, '_');
}

function isWithinDirectory(targetPath: string, rootDir: string): boolean {
  const resolvedTarget = path.resolve(targetPath);
  const resolvedRoot = path.resolve(rootDir);
  return resolvedTarget === resolvedRoot || resolvedTarget.startsWith(`${resolvedRoot}${path.sep}`);
}

export async function uploadToLocal(
  file: File,
  organizationId: string
): Promise<LocalUploadResult> {
  try {
    if (!validStorageOrganization(organizationId)) return { success: false, error: 'Invalid workspace' };
    const ext = file.name.includes('.') ? file.name.split('.').pop() || 'bin' : 'bin';
    const safeExt = sanitizeSegment(ext);
    const fileName = `${nanoid()}.${safeExt}`;
    const targetDir = path.join(PRIVATE_UPLOADS_ROOT, organizationId, 'docs');
    await fs.mkdir(targetDir, { recursive: true });

    const fullPath = path.join(targetDir, fileName);
    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(fullPath, buffer);

    return {
      success: true,
      path: fullPath,
      url: undefined,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Local upload failed',
    };
  }
}

async function localUploadPath(filePath: string, organizationId: string) {
  if (!filePath || !validStorageOrganization(organizationId)) return null;
  const key = workspaceObjectKey(filePath, organizationId);
  for (const root of [PRIVATE_UPLOADS_ROOT, LEGACY_PUBLIC_UPLOADS_ROOT]) {
    const workspaceRoot = path.resolve(root, organizationId);
    const candidate = path.isAbsolute(filePath) && isWithinDirectory(filePath, workspaceRoot)
      ? filePath : key ? path.resolve(root, key) : null;
    if (!candidate || !isWithinDirectory(candidate, workspaceRoot)) continue;
    try {
      const realRoot = await fs.realpath(root);
      const realPath = await fs.realpath(candidate);
      if (!isWithinDirectory(realPath, path.join(realRoot, organizationId))) continue;
      if ((await fs.stat(realPath)).isFile()) return realPath;
    } catch (error) {
      if (!['ENOENT', 'ENOTDIR'].includes((error as NodeJS.ErrnoException).code ?? '')) throw error;
    }
  }

  return null;
}

export async function readLocalUploadWithFallback(filePath: string, organizationId: string) {
  const resolvedPath = await localUploadPath(filePath, organizationId);
  if (!resolvedPath) return null;
  return { buffer: await fs.readFile(resolvedPath), resolvedPath };
}

export async function writeLocalCapture(key: string, organizationId: string, bytes: Buffer) {
  if (workspaceObjectKey(key, organizationId) !== key || !key.startsWith(`${organizationId}/docs/capture_`)) {
    throw new Error('Invalid capture object key');
  }
  const destination = path.resolve(PRIVATE_UPLOADS_ROOT, key);
  await fs.mkdir(path.dirname(destination), { recursive: true });
  const root = await fs.realpath(PRIVATE_UPLOADS_ROOT);
  const parent = await fs.realpath(path.dirname(destination));
  if (parent !== path.join(root, organizationId, 'docs')) throw new Error('Invalid capture storage location');
  await fs.writeFile(path.join(parent, path.basename(destination)), bytes, { flag: 'wx' });
}

export async function removeWorkspaceLocalUpload(filePath: string, organizationId: string) {
  const resolvedPath = await localUploadPath(filePath, organizationId);
  if (!resolvedPath) return false;
  try { await fs.unlink(resolvedPath); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
  return true;
}
