import { z } from 'zod';

export const conversationSchema = z.object({
  title: z.string().max(200).optional(),
  messages: z.array(z.any()),
  revision: z.number().int().nonnegative().optional(),
});
