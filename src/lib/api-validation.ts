import { NextRequest } from 'next/server';
import { z } from 'zod';

export async function validateRequest<T extends z.ZodTypeAny>(
  request: NextRequest,
  schema: T
): Promise<
  | { success: true; data: z.infer<T>; error?: never; details?: never }
  | { success: false; error: string; details?: any; data?: never }
> {
  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return {
        success: false,
        error: 'Validation failed',
        details: parsed.error.format(),
      };
    }
    return { success: true, data: parsed.data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Invalid JSON payload',
    };
  }
}
