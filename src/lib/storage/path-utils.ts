import { supabaseAdmin } from '@/lib/supabase';
import { readLocalUploadWithFallback } from '@/lib/local-storage';
import { workspaceObjectKey } from './object-key';

export async function downloadFileWithFallback(
  filePath: string,
  organizationId: string
): Promise<{
  data: Blob | null;
  actualPath: string;
  error: { message: string } | null;
}> {
  if (!filePath) {
    return { data: null, actualPath: '', error: { message: 'Missing file path' } };
  }

  // Try safe local upload storage (.local-uploads or legacy public/uploads) first
  const localMatch = await readLocalUploadWithFallback(filePath, organizationId);
  if (localMatch) {
    return {
      data: new Blob([new Uint8Array(localMatch.buffer)]),
      actualPath: localMatch.resolvedPath,
      error: null,
    };
  }

  if (!supabaseAdmin) {
    return {
      data: null,
      actualPath: filePath,
      error: { message: 'Storage unavailable' },
    };
  }

  const key = workspaceObjectKey(filePath, organizationId);
  if (key) {
    try {
      const { data, error } = await supabaseAdmin.storage.from('documents').download(key);
      if (data && !error) return { data, actualPath: key, error: null };
    } catch {
      return { data: null, actualPath: filePath, error: { message: 'Storage unavailable' } };
    }
  }

  return {
    data: null,
    actualPath: filePath,
    error: { message: 'File not found' },
  };
}
