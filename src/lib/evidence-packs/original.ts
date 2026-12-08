import { createHash } from 'node:crypto';
import path from 'node:path';
import { downloadFileWithFallback } from '@/lib/storage/path-utils';
import { EvidenceError } from './redaction';

type Original = { id: string; filePath: string | null; size: number };
export const archiveLimit = 32 * 1024 * 1024;

export function originalPath(row: Original) {
  return row.size > 0 && Boolean(row.filePath && row.filePath !== `/documents/${row.id}`);
}

function inWorkspace(filePath: string, organizationId: string) {
  if (!path.isAbsolute(filePath)) {
    const parts = filePath.split('/');
    return parts.length >= 3 && parts[0] === organizationId &&
      parts.slice(1).every(part => /^[\w.-]+$/.test(part) && part !== '.' && part !== '..');
  }
  const safeOrg = organizationId.replace(/[^a-zA-Z0-9._-]/g, '_');
  if (safeOrg === '.' || safeOrg === '..') return false;
  return ['.local-uploads', 'public/uploads'].some(root => {
    const relative = path.relative(path.resolve(root, safeOrg, 'docs'), filePath);
    return Boolean(relative && /^[\w.-]+$/.test(relative) && relative !== '.' && relative !== '..');
  });
}

export async function readOriginalBytes(row: Original, organizationId: string) {
  if (!originalPath(row) || !row.filePath || !inWorkspace(row.filePath, organizationId)) {
    throw new EvidenceError('The original file is unavailable. Choose a recorded text copy.', 422);
  }
  if (row.size > archiveLimit) throw new EvidenceError('The original exceeds the 32 MiB package limit.', 413);
  const { data } = await downloadFileWithFallback(row.filePath, organizationId);
  if (!data || data.size !== row.size) throw new EvidenceError('The selected original could not be verified in storage.', 422);
  return Buffer.from(await data.arrayBuffer());
}

export const originalDigest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
