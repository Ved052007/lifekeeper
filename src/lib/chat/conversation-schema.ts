import { readBoundedJson, RequestBodyError } from '@/lib/security/request-body';
import { z } from 'zod';

export const conversationSchema = z.object({
  title: z.string().max(200).optional(),
  messages: z.array(z.strictObject({
    id: z.string().min(1).max(128).optional(),
    role: z.enum(['user', 'assistant', 'system']),
    content: z.string().max(100_000),
    timestamp: z.iso.datetime({ offset: true }).optional(),
    metadata: z.record(z.string(), z.unknown()).optional(),
  })).max(500),
  revision: z.number().int().nonnegative().optional(),
});

// Legacy history saves carry plain transcript entries. Approval intents and
// citations are produced only by the assistant route.
export async function readConversation(request: Request) {
  try {
    const parsed = conversationSchema.safeParse(await readBoundedJson(request, 3 * 1024 * 1024));
    if (parsed.success) return parsed.data;
    return Response.json({ error: 'Invalid conversation' }, { status: 400 });
  } catch (error) {
    if (!(error instanceof RequestBodyError)) throw error;
    return Response.json({ error: error.message }, { status: error.status });
  }
}
