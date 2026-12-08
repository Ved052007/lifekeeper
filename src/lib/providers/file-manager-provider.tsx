'use client';

import React, { createContext, useContext, useState, useCallback } from 'react';
import { validateFile, type FileValidationResult } from '@/lib/file-validation';
import { formatFileSize } from '@/lib/exif-utils';

export interface StorageUploadResult {
  success: boolean;
  data?: any;
  error?: string;
}

export interface FileManagerContextValue {
  isUploading: boolean;
  uploadProgress: number;
  formatFileSize: (bytes: number) => string;
  fileOps: {
    validateFile: (file: File, maxSize?: number) => FileValidationResult;
    formatFileSize: (bytes: number) => string;
  };
  storageOps: {
    uploadFile: (
      file: File,
      organizationId: string,
      folderId?: string
    ) => Promise<StorageUploadResult>;
  };
}

const defaultFileOps = {
  validateFile: (file: File, maxSize?: number) => validateFile(file, maxSize),
  formatFileSize,
};

const defaultContext: FileManagerContextValue = {
  isUploading: false,
  uploadProgress: 0,
  formatFileSize,
  fileOps: defaultFileOps,
  storageOps: {
    uploadFile: async () => ({ success: false, error: 'FileManagerProvider not mounted' }),
  },
};

const FileManagerContext = createContext<FileManagerContextValue>(defaultContext);

export function FileManagerProvider({ children }: { children: React.ReactNode }) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const uploadFile = useCallback(
    async (
      file: File,
      organizationId: string,
      folderId?: string
    ): Promise<StorageUploadResult> => {
      setIsUploading(true);
      setUploadProgress(15);

      try {
        const formData = new FormData();
        formData.append('file', file);
        if (organizationId) formData.append('organizationId', organizationId);
        if (folderId) formData.append('folderId', folderId);

        setUploadProgress(45);
        const response = await fetch('/api/v1/documents/upload', {
          method: 'POST',
          body: formData,
          credentials: 'include',
        });

        setUploadProgress(85);
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          return {
            success: false,
            error: payload.error || payload.details || `Upload failed (${response.status})`,
          };
        }

        setUploadProgress(100);
        return {
          success: true,
          data: payload,
        };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Upload failed',
        };
      } finally {
        setIsUploading(false);
        setTimeout(() => setUploadProgress(0), 300);
      }
    },
    []
  );

  return (
    <FileManagerContext.Provider
      value={{
        isUploading,
        uploadProgress,
        formatFileSize,
        fileOps: defaultFileOps,
        storageOps: { uploadFile },
      }}
    >
      {children}
    </FileManagerContext.Provider>
  );
}

export function useFileManager(): FileManagerContextValue {
  return useContext(FileManagerContext);
}
