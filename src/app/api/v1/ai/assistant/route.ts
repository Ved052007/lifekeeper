import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from '@/lib/db';
import { guardUsage } from '@/lib/billing/usage-guard';
import { UsageType, UsageTrackingService } from '@/lib/usage-tracking';
import { checkRateLimit, rateLimitConfigs } from '@/lib/rate-limit';
import { LifeAssistantOrchestrator } from '@/lib/ai/assistant/orchestrator';
import { assistantIntentRequest, AssistantIntentError, cancelAssistantWrite, confirmAssistantWrite,
  prepareAssistantWrite } from '@/lib/ai/assistant/write-intents';
import { canWriteRecords } from '@/lib/security/access-policy';
import { readBoundedJson, RequestBodyError } from '@/lib/security/request-body';
import type { AssistantMessage } from '@/lib/ai/assistant/types';

const privateHeaders = { 'Cache-Control': 'private, no-store' };

export const maxDuration = 60;

function reply(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: privateHeaders });
}

const AssistantChatSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().min(1).max(10000),
      })
    )
    .min(1)
    .max(50).refine(items => items.at(-1)?.role === 'user' && Boolean(items.at(-1)?.content.trim())),
  documentId: z.string().trim().min(1).max(128).optional(),
  conversationId: z.string().max(128).nullable().optional(),
});

export async function POST(request: NextRequest) {
  const requestId = randomUUID();
  const response = await handleAssistant(request, requestId);
  response.headers.set('X-Request-Id', requestId);
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

// Prisma reads can outlive the request. Stop waiting promptly and keep the
// write path behind an abort check. Do not race an in-flight commit.
async function interruptible<T>(signal: AbortSignal, read: () => PromiseLike<T>): Promise<T> {
  signal.throwIfAborted();
  let stop: () => void;
  const interrupted = new Promise<never>((_, reject) => {
    stop = () => reject(signal.reason);
    signal.addEventListener('abort', stop, { once: true });
  });
  try {
    return await Promise.race([read(), interrupted]);
  } finally {
    signal.removeEventListener('abort', stop!);
  }
}

async function handleAssistant(request: NextRequest, requestId: string) {
  const started = performance.now();
  let stage = 'init';
  const timeoutSignal = AbortSignal.timeout(45_000);
  const signal = AbortSignal.any([request.signal, timeoutSignal]);
  try {
    stage = 'auth';
    const { userId } = await interruptible(signal, () => auth());
    if (!userId) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    stage = 'user';
    const user = await interruptible(signal, () => db.user.findUnique({
      where: { clerkId: userId, deletedAt: null, organization: { deletedAt: null } },
      select: { id: true, organizationId: true, role: true, timezone: true, deletedAt: true, organization: { select: { deletedAt: true, planType: true } } },
    }));

    if (!user || user.deletedAt || user.organization.deletedAt) {
      return NextResponse.json({ success: false, error: 'User account not found' }, { status: 403 });
    }

    stage = 'rate_limit';
    const rateLimit = await interruptible(signal, () => checkRateLimit(request, rateLimitConfigs.ai, 'ai-assistant', user.id));
    if (!rateLimit.success) {
      return NextResponse.json(
        { success: false, error: 'Rate limit exceeded. Please wait a moment.' },
        { status: 429, headers: rateLimit.headers }
      );
    }

    stage = 'body';
    const body = await interruptible(signal, () => readBoundedJson(request, 3 * 1024 * 1024, signal));
    signal.throwIfAborted();
    const context = {
      organizationId: user.organizationId,
      userId: user.id,
      timeZone: user.timezone,
      role: user.role,
    };

    if (body && typeof body === 'object' && 'action' in body) {
      stage = 'intent';
      if (!canWriteRecords(user.role)) return reply({ success: false, error: 'Write permission required' }, 403);
      const parsed = assistantIntentRequest.safeParse(body);
      if (!parsed.success) return reply({ success: false, error: 'Review the action again before confirming it.' }, 400);
      const action = parsed.data;
      if (action.action === 'prepare_tool') {
        const pendingConfirmation = await prepareAssistantWrite(context, action.toolName, action.payload);
        return reply({ success: true, pendingConfirmation });
      }
      if (action.action === 'cancel_tool') {
        await cancelAssistantWrite(context, action.confirmationId);
        return reply({ success: true });
      }
      const result = await confirmAssistantWrite(context, action.confirmationId, action.toolName, action.payload);
      const resultCitations = result.citations?.length ? result.citations : [result.citation];
      const now = new Date().toISOString();
      const message: AssistantMessage = {
        id: `msg_${action.confirmationId}`, role: 'assistant', content: result.message, createdAt: now,
        citations: resultCitations, linkedRecords: resultCitations,
        toolActivities: [{ id: action.confirmationId, toolName: action.toolName, label: 'Approved action completed',
          status: 'completed', summary: result.message, timestamp: now }],
      };
      return reply({ success: true, message, executionResult: result });
    }

    // Action 2: Standard Conversational Message
    const parsedChat = AssistantChatSchema.safeParse(body);
    if (!parsedChat.success) {
      return reply({ success: false, error: 'Invalid chat message payload.' }, 400);
    }

    stage = 'usage_guard';
    const usageError = await interruptible(signal, () => guardUsage(user.organizationId, UsageType.AI_QUERY, 1, {
      fallbackPlanType: user.organization?.planType,
    }));
    if (usageError) return usageError;

    const { messages, conversationId, documentId } = parsedChat.data;
    stage = 'history';
    const where = conversationId ? { id: conversationId, organizationId: user.organizationId, userId: user.id } : null;
    const existing = where ? await interruptible(signal, () =>
      db.conversation.findFirst({ where, select: { messages: true, revision: true } })) : null;
    if (where && !existing) return reply({ success: false, error: 'Conversation unavailable.' }, 404);
    stage = 'orchestrator';
    const orchestratorResult = await interruptible(signal, () => LifeAssistantOrchestrator.process({
      messages: messages.slice(-10), timeZone: user.timezone, context, signal, documentId,
    }));
    signal.throwIfAborted();

    // Track AI query usage (1 query per turn)
    stage = 'usage_track';
    await UsageTrackingService.trackAIQueryUsage(
      user.organizationId,
      1,
      { source: 'life_assistant_query', model: orchestratorResult.modelUsed, ...orchestratorResult.usage }
    );

    signal.throwIfAborted();
    const assistantMsg: AssistantMessage = {
      id: `msg_${randomUUID()}`,
      role: 'assistant',
      content: orchestratorResult.reply,
      createdAt: new Date().toISOString(),
      citations: orchestratorResult.citations,
      linkedRecords: orchestratorResult.linkedRecords,
      toolActivities: orchestratorResult.toolActivities,
      pendingConfirmation: orchestratorResult.pendingConfirmation,
      ...(documentId ? { documentId } : {}),
    };

    // A stale tab must not replace another turn or report an unsaved turn as saved.
    let saved = false;
    let targetConversationId = conversationId;
    const turn = [messages[messages.length - 1], assistantMsg];
    stage = 'save';
    try {
      if (where) {
        if (existing && Array.isArray(existing.messages)) {
          const updated = await db.conversation.updateMany({
            where: { ...where, revision: existing.revision },
            data: { messages: [...existing.messages, ...turn] as object[], revision: { increment: 1 } },
          });
          saved = updated.count === 1;
        }
      } else {
        const created = await db.conversation.create({
          data: { organizationId: user.organizationId, userId: user.id,
            title: messages.at(-1)!.content.trim().slice(0, 60), messages: turn as object[] },
          select: { id: true },
        });
        targetConversationId = created.id;
        saved = true;
      }
    } catch {
      saved = false;
    }

    // Include failed conditional updates as well as exceptions. Never log prompts or source identifiers.
    const failedTools = orchestratorResult.toolActivities.filter(item => item.status === 'failed').map(item => item.toolName);
    const elapsedMs = Math.round(performance.now() - started);
    if (!saved || failedTools.length || elapsedMs >= 5000) {
      console.warn('assistant.turn', { requestId, saved, failedTools, elapsedMs, citationCount: assistantMsg.citations?.length ?? 0 });
    }
    return reply({
      success: true,
      message: assistantMsg,
      citations: orchestratorResult.citations,
      linkedRecords: orchestratorResult.linkedRecords,
      toolActivities: orchestratorResult.toolActivities,
      pendingConfirmation: orchestratorResult.pendingConfirmation,
      conversationId: targetConversationId,
      saved,
    });
  } catch (error: unknown) {
    // AbortSignal can throw a DOMException created in another realm.
    const errorName = error && typeof error === 'object' && 'name' in error ? String(error.name) : undefined;
    const timedOut = timeoutSignal.aborted || errorName === 'TimeoutError';
    if (request.signal.aborted || timedOut || errorName === 'AbortError') {
      console.warn('assistant.interrupted', {
        requestId,
        stage,
        elapsedMs: Math.round(performance.now() - started),
        timedOut,
        clientAborted: request.signal.aborted,
        errorName,
      });
      return reply({
        success: false,
        error: timedOut
          ? 'The assistant request timed out. Please retry.'
          : 'The assistant request was interrupted. Please retry.',
      }, 504);
    }
    if (error instanceof AssistantIntentError || error instanceof RequestBodyError) {
      return reply({ success: false, error: error.message }, error.status);
    }
    if (['P2025', 'P2034'].includes((error as { code?: string })?.code ?? '')) {
      return reply({ success: false, error: 'The record changed. Review the current action and try again.' }, 409);
    }
    console.error('assistant.request.failed', { requestId });
    return reply({ success: false, error: 'Unable to process assistant request right now.' }, 500);
  }
}
