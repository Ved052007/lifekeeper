import { z } from 'zod';

export const UnifiedUpdateSchema = z
  .object({
    section: z.string().optional(),
    action: z.string().optional(),
    data: z.record(z.string(), z.any()).optional(),
  })
  .passthrough();

export const AddPermissionSchema = z
  .object({
    section: z.string().optional(),
    action: z.string().optional(),
    data: z
      .object({
        userId: z.string().optional(),
        permission: z.string().optional(),
        expiresAt: z.string().optional().nullable(),
        isPublic: z.boolean().optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

export const CreateShareSchema = z
  .object({
    section: z.string().optional(),
    action: z.string().optional(),
    data: z
      .object({
        isShared: z.boolean().optional(),
        expiresAt: z.string().optional().nullable(),
        password: z.string().optional().nullable(),
        allowDownload: z.boolean().optional(),
        allowPreview: z.boolean().optional(),
        trackViews: z.boolean().optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

export const UpdateStatusSchema = z
  .object({
    section: z.string().optional(),
    action: z.string().optional(),
    data: z
      .object({
        currentStatus: z.string().optional(),
        progress: z.number().optional(),
        currentStep: z.string().optional().nullable(),
        error: z.string().optional().nullable(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

export const AddEntitiesSchema = z
  .object({
    section: z.literal('entities').optional(),
    action: z.string().optional(),
    data: z.object({
      entities: z.array(z.any()),
    }),
  })
  .passthrough();
