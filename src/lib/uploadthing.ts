import { createUploadthing, type FileRouter } from 'uploadthing/next';

const f = createUploadthing();

export const ourFileRouter = {
  editorUploader: f({
    image: { maxFileSize: '16MB', maxFileCount: 5 },
    pdf: { maxFileSize: '32MB', maxFileCount: 5 },
    text: { maxFileSize: '16MB', maxFileCount: 5 },
    blob: { maxFileSize: '32MB', maxFileCount: 5 },
  })
    .middleware(async () => {
      return { uploadedAt: new Date().toISOString() };
    })
    .onUploadComplete(async ({ file }) => {
      return {
        url: file.ufsUrl || file.url,
        name: file.name,
        size: file.size,
      };
    }),
} satisfies FileRouter;

export type OurFileRouter = typeof ourFileRouter;
