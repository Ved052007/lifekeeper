import { ALLOWED_FILE_TYPES, MAX_FILE_SIZE } from '@/lib/constants';

export interface FileValidationResult {
  isValid: boolean;
  error?: string;
  originalMimeType: string;
  correctedMimeType?: string;
}

const EXTENSION_TO_MIME: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  txt: 'text/plain',
  md: 'text/markdown',
  csv: 'text/csv',
  json: 'application/json',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
};

const SUPPORTED_MIMES = new Set<string>([
  ...ALLOWED_FILE_TYPES,
  'image/jpg',
  'text/csv',
  'application/json',
  'image/svg+xml',
]);

export function validateFile(file: File, maxSize = MAX_FILE_SIZE): FileValidationResult {
  if (!file) {
    return { isValid: false, error: 'No file provided', originalMimeType: '' };
  }

  if (file.size === 0) {
    return {
      isValid: false,
      error: `File "${file.name}" is empty`,
      originalMimeType: file.type || '',
    };
  }

  if (file.size > maxSize) {
    const maxMb = Math.round(maxSize / (1024 * 1024));
    return {
      isValid: false,
      error: `File "${file.name}" exceeds the ${maxMb}MB size limit`,
      originalMimeType: file.type || '',
    };
  }

  const ext = file.name.includes('.') ? file.name.split('.').pop()?.toLowerCase() || '' : '';
  const inferredMime = EXTENSION_TO_MIME[ext];
  const reportedMime = (file.type || '').toLowerCase();

  if (reportedMime && SUPPORTED_MIMES.has(reportedMime)) {
    return {
      isValid: true,
      originalMimeType: file.type,
    };
  }

  if (inferredMime && SUPPORTED_MIMES.has(inferredMime)) {
    return {
      isValid: true,
      originalMimeType: file.type,
      correctedMimeType: inferredMime,
    };
  }

  return {
    isValid: false,
    error: `Unsupported file type for "${file.name}" (${reportedMime || ext || 'unknown'})`,
    originalMimeType: file.type || '',
  };
}

export function getEffectiveMimeType(result: FileValidationResult): string {
  return result.correctedMimeType || result.originalMimeType || 'application/octet-stream';
}

export function createCorrectedFile(file: File, mimeType: string): File {
  try {
    return new File([file], file.name, {
      type: mimeType,
      lastModified: file.lastModified,
    });
  } catch {
    return file;
  }
}

export function isVideoFile(fileOrMime: File | string): boolean {
  const mime = typeof fileOrMime === 'string' ? fileOrMime : fileOrMime?.type || '';
  const name = typeof fileOrMime === 'string' ? '' : fileOrMime?.name || '';
  return (
    mime.toLowerCase().startsWith('video/') ||
    /\.(mp4|webm|mov|avi|mkv|m4v)$/i.test(name)
  );
}
