export interface ExifData {
  fileName: string;
  fileSize: number;
  mimeType: string;
  width?: number;
  height?: number;
  duration?: number;
  dateTaken?: string;
  cameraMake?: string;
  cameraModel?: string;
  gpsLatitude?: number;
  gpsLongitude?: number;
  title?: string;
  description?: string;
  tags?: string[];
  author?: string;
  raw?: Record<string, any>;
}

export interface EditableExifData {
  fileName: string;
  title?: string;
  description?: string;
  tags?: string[];
  author?: string;
  dateTaken?: string;
}

export async function extractExifData(file: File | any): Promise<ExifData> {
  return {
    fileName: file?.name || 'Unknown',
    fileSize: file?.size || 0,
    mimeType: file?.type || 'application/octet-stream',
    tags: [],
    raw: {},
  };
}

export function getEditableMetadata(exifData: ExifData): EditableExifData {
  return {
    fileName: exifData.fileName,
    title: exifData.title || exifData.fileName,
    description: exifData.description || '',
    tags: exifData.tags || [],
    author: exifData.author || '',
    dateTaken: exifData.dateTaken || '',
  };
}

export async function createFileWithUpdatedMetadata(
  file: File | any,
  metadata: EditableExifData
): Promise<File | any> {
  if (typeof File !== 'undefined' && file instanceof File) {
    return new File([file], metadata.fileName || file.name, {
      type: file.type,
      lastModified: Date.now(),
    });
  }
  return { ...file, name: metadata.fileName || file?.name };
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

export function formatDuration(seconds: number): string {
  if (!seconds || Number.isNaN(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function validateFileName(name: string): {
  isValid: boolean;
  error?: string;
} {
  if (!name || !name.trim()) {
    return { isValid: false, error: 'Filename is required' };
  }
  if (/[<>:"/\\|?*]/.test(name)) {
    return { isValid: false, error: 'Filename contains invalid characters' };
  }
  return { isValid: true };
}
