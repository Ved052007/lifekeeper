import { isDeepStrictEqual } from 'node:util';
import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { readConversation } from '@/lib/chat/conversation-schema';
type Context = { params: Promise<{ id: string }> };
async function owner(context: Context) {
  const user = await getCurrentUser();
  if (!user) return null;
  return { id: (await context.params).id, organizationId: user.organizationId, userId: user.id };
}
export async function GET(_request: NextRequest, context: Context) {
  const where = await owner(context);
  if (!where) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const conversation = await prisma.conversation.findFirst({ where });
  if (!conversation) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
  // Saved proposals are snapshots. Only the signed-in actor's current intent can authorize review.
  const messages = Array.isArray(conversation.messages) ? conversation.messages : [];
  const proposals = messages.map(message => {
    if (!message || typeof message !== 'object' || Array.isArray(message)) return null;
    const proposal = message.pendingConfirmation;
    return proposal && typeof proposal === 'object' && !Array.isArray(proposal) ? proposal : null;
  });
  const ids = proposals.flatMap(p => typeof p?.id === 'string' ? [p.id] : []);
  if (ids.length) {
    const intents = await prisma.assistantWriteIntent.findMany({
      where: { actorId: where.userId, organizationId: where.organizationId, id: { in: ids } },
      select: { id: true, operation: true, payload: true, consumedAt: true, revokedAt: true, expiresAt: true },
    });
    const current = new Map(intents.map(intent => [intent.id, intent]));
    conversation.messages = messages.map((message, index) => {
      const proposal = proposals[index];
      if (!proposal || !message || typeof message !== 'object' || Array.isArray(message)) return message;
      const intent = typeof proposal.id === 'string' && current.get(proposal.id);
      const status = !intent || intent.operation !== proposal.toolName || !isDeepStrictEqual(intent.payload, proposal.payload)
        ? 'unavailable' : intent.consumedAt ? 'confirmed' : intent.revokedAt ? 'cancelled'
        : intent.expiresAt <= new Date() ? 'expired' : 'pending';
      return { ...message, pendingConfirmation: { ...proposal, status } };
    });
  }
  return NextResponse.json({ conversation }, { headers: { 'Cache-Control': 'private, no-store' } });
}
export async function PUT(request: NextRequest, context: Context) {
  const where = await owner(context);
  if (!where) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const parsed = await readConversation(request);
  if (parsed instanceof Response) return parsed;
  if (parsed.revision === undefined) return NextResponse.json({ error: 'Invalid conversation or missing revision' }, { status: 400 });
  const { messages, title, revision } = parsed;
  const result = await prisma.conversation.updateMany({ where: { ...where, revision }, data: { messages: messages as object[], ...(title ? { title } : {}), revision: { increment: 1 } } });
  if (result.count !== 1) return NextResponse.json({ error: 'Conversation changed in another tab. Reload before saving.' }, { status: 409 });
  return NextResponse.json({ conversation: await prisma.conversation.findFirst({ where }) });
}
export async function DELETE(_request: NextRequest, context: Context) {
  const where = await owner(context);
  if (!where) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  await prisma.conversation.deleteMany({ where });
  return NextResponse.json({ success: true });
}
