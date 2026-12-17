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

function reply(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: privateHeaders });
}

const AssistantChatSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().min(1).max(10000),
      }).passthrough()
    )
    .min(1)
    .max(50),
  conversationId: z.string().max(128).nullable().optional(),
  model: z.string().max(100).nullable().optional(),
  temperature: z.number().min(0).max(1.5).nullable().optional(),
}).passthrough();

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const user = await db.user.findUnique({
      where: { clerkId: userId, deletedAt: null, organization: { deletedAt: null } },
      select: { id: true, organizationId: true, role: true, timezone: true, deletedAt: true, organization: { select: { deletedAt: true, planType: true } } },
    });

    if (!user || user.deletedAt || user.organization.deletedAt) {
      return NextResponse.json({ success: false, error: 'User account not found' }, { status: 403 });
    }

    const rateLimit = await checkRateLimit(request, rateLimitConfigs.ai, 'ai-assistant', user.id);
    if (!rateLimit.success) {
      return NextResponse.json(
        { success: false, error: 'Rate limit exceeded. Please wait a moment.' },
        { status: 429, headers: rateLimit.headers }
      );
    }

    const body = await readBoundedJson(request, 3 * 1024 * 1024);
    const context = {
      organizationId: user.organizationId,
      userId: user.id,
      role: user.role,
    };

    if (body && typeof body === 'object' && 'action' in body) {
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

    const usageError = await guardUsage(user.organizationId, UsageType.AI_QUERY, 1, {
      fallbackPlanType: user.organization?.planType,
    });
    if (usageError) return usageError;

    const { messages: rawMessages, conversationId, model, temperature } = parsedChat.data;
    const messages = rawMessages as Array<{
      role: 'user' | 'assistant' | 'system';
      content: string;
    }>;

    const orchestratorResult = await LifeAssistantOrchestrator.process({
      messages,
      timeZone: user.timezone,
      context,
      model: model || undefined,
      temperature: temperature ?? undefined,
    });

    // Track AI query usage (1 query per turn)
    await UsageTrackingService.trackAIQueryUsage(
      user.organizationId,
      1,
      { source: 'life_assistant_query' }
    );

    const assistantMsg: AssistantMessage = {
      id: `msg_${randomUUID()}`,
      role: 'assistant',
      content: orchestratorResult.reply,
      createdAt: new Date().toISOString(),
      citations: orchestratorResult.citations,
      linkedRecords: orchestratorResult.linkedRecords,
      toolActivities: orchestratorResult.toolActivities,
      pendingConfirmation: orchestratorResult.pendingConfirmation,
    };

    // Save to conversation if conversationId is provided or create new one
    const targetConversationId = conversationId;
    try {
      if (conversationId) {
        const existing = await db.conversation.findFirst({
          where: { id: conversationId, organizationId: user.organizationId, userId: user.id },
        });
        if (existing?.userId === user.id) {
          const currentMsgs = Array.isArray(existing.messages) ? (existing.messages as unknown as AssistantMessage[]) : [];
          await db.conversation.updateMany({
            where: { id: conversationId, organizationId: user.organizationId, userId: user.id, revision: existing.revision },
            data: {
              messages: [...currentMsgs, messages[messages.length - 1], assistantMsg] as unknown as object,
              revision: { increment: 1 },
            },
          });
        }
      }
    } catch {
      console.warn('Failed to auto-save assistant conversation');
    }

    return reply({
      success: true,
      message: assistantMsg,
      citations: orchestratorResult.citations,
      linkedRecords: orchestratorResult.linkedRecords,
      toolActivities: orchestratorResult.toolActivities,
      pendingConfirmation: orchestratorResult.pendingConfirmation,
      conversationId: targetConversationId,
    });
  } catch (error: unknown) {
    if (error instanceof AssistantIntentError || error instanceof RequestBodyError) {
      return reply({ success: false, error: error.message }, error.status);
    }
    if (['P2025', 'P2034'].includes((error as { code?: string })?.code ?? '')) {
      return reply({ success: false, error: 'The record changed. Review the current action and try again.' }, 409);
    }
    console.error('Life Assistant request failed');
    return reply({ success: false, error: 'Unable to process assistant request right now.' }, 500);
  }
}
