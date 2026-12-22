import { z } from 'zod';
import { DocumentType } from '@/types/documents';

const entityInputSchema = z.object({
  id: z.string().optional(),
  type: z.string().min(1),
  text: z.string().optional(),
  value: z.string().optional(),
  confidence: z.number().min(0).max(1).optional(),
  startOffset: z.number().int().min(0).optional(),
  endOffset: z.number().int().min(0).optional(),
  context: z.string().nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).nullable().optional(),
});

export const DocumentUpdateSchema = z
  .object({
    name: z.string().min(1).max(255).optional(),
    folderId: z.string().nullable().optional(),
    tags: z.array(z.string().max(100)).optional(),
    documentType: z.nativeEnum(DocumentType).optional(),
    description: z.string().max(5000).nullable().optional(),
    workflowStatus: z.enum(['DRAFT', 'REVIEW', 'APPROVED', 'REJECTED', 'ARCHIVED']).optional(),
    restore: z.boolean().optional(),
    source: z.string().optional(),
    content: z.record(z.string(), z.unknown()).optional(),
    analysis: z.record(z.string(), z.unknown()).optional(),
    contractAnalysis: z.record(z.string(), z.unknown()).optional(),
    entities: z
      .union([
        z.array(entityInputSchema),
        z.object({ entities: z.array(entityInputSchema) }).passthrough(),
      ])
      .optional(),
    aiData: z
      .object({
        content: z.record(z.string(), z.unknown()).optional(),
        structure: z.record(z.string(), z.unknown()).optional(),
        analysis: z.record(z.string(), z.unknown()).optional(),
      })
      .passthrough()
      .optional(),
  });

export type DocumentUpdateInput = z.infer<typeof DocumentUpdateSchema>;
