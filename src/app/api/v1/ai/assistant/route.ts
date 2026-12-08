import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { guardUsage } from '@/lib/billing/usage-guard';
import { UsageType, UsageTrackingService } from '@/lib/usage-tracking';
import { checkRateLimit, rateLimitConfigs } from '@/lib/rate-limit';
import { LifeAssistantOrchestrator } from '@/lib/ai/assistant/orchestrator';
import {
  createReminderSchema,
  updateRecordSchema,
  executeCreateReminder,
  executeUpdateRecord,
  type AssistantSecurityContext,
} from '@/lib/ai/assistant/tools';
import type {
  AssistantMessage,
  CreateReminderArgs,
  UpdateRecordArgs,
} from '@/lib/ai/assistant/types';

const AssistantChatSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant', 'system']),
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
      where: { clerkId: userId },
      select: { id: true, organizationId: true },
    });

    if (!user) {
      return NextResponse.json({ success: false, error: 'User account not found' }, { status: 403 });
    }

    const rateLimit = await checkRateLimit(request, rateLimitConfigs.ai, 'ai-assistant');
    if (!rateLimit.success) {
      return NextResponse.json(
        { success: false, error: 'Rate limit exceeded. Please wait a moment.' },
        { status: 429, headers: rateLimit.headers }
      );
    }

    const usageError = await guardUsage(user.organizationId, UsageType.AI_QUERY);
    if (usageError) return usageError;

    const body = await request.json();
    const context: AssistantSecurityContext = {
      organizationId: user.organizationId,
      userId: user.id,
    };

    // Action 1: Confirm Tool Execution (User clicked "Confirm" on an action card)
    if (body.action === 'confirm_tool') {
      const { toolName, payload } = body;
      if (toolName === 'create_reminder') {
        const parsedReminder = createReminderSchema.safeParse({
          ...(payload && typeof payload === 'object' ? payload : {}),
          confirmed: true,
        });
        if (!parsedReminder.success) {
          return NextResponse.json(
            { success: false, error: 'Invalid reminder confirmation payload.' },
            { status: 400 }
          );
        }
        const reminderArgs: CreateReminderArgs = {
          ...(parsedReminder.data as CreateReminderArgs),
          confirmed: true,
        };
        const result = await executeCreateReminder(reminderArgs, context);

        const responseMsg: AssistantMessage = {
          id: `msg_${Date.now()}`,
          role: 'assistant',
          content: `✅ **Confirmed & Created**: ${result.message}`,
          createdAt: new Date().toISOString(),
          citations: result.citation ? [result.citation] : [],
          linkedRecords: result.citation ? [result.citation] : [],
          toolActivities: [
            {
              id: `act_${Date.now()}`,
              toolName: 'create_reminder',
              label: 'Created reminder in timeline',
              status: 'completed',
              summary: result.message,
              timestamp: new Date().toISOString(),
            },
          ],
        };

        return NextResponse.json({
          success: true,
          message: responseMsg,
          executionResult: result,
        });
      }

      if (toolName === 'update_record') {
        const parsedUpdate = updateRecordSchema.safeParse({
          ...(payload && typeof payload === 'object' ? payload : {}),
          confirmed: true,
        });
        if (!parsedUpdate.success) {
          return NextResponse.json(
            { success: false, error: 'Invalid record update confirmation payload.' },
            { status: 400 }
          );
        }
        const updateArgs: UpdateRecordArgs = {
          ...(parsedUpdate.data as UpdateRecordArgs),
          confirmed: true,
        };
        const result = await executeUpdateRecord(updateArgs, context);

        const responseMsg: AssistantMessage = {
          id: `msg_${Date.now()}`,
          role: 'assistant',
          content: `✅ **Confirmed & Updated**: ${result.message}`,
          createdAt: new Date().toISOString(),
          citations: result.citation ? [result.citation] : [],
          linkedRecords: result.citation ? [result.citation] : [],
          toolActivities: [
            {
              id: `act_${Date.now()}`,
              toolName: 'update_record',
              label: 'Updated record in vault',
              status: 'completed',
              summary: result.message,
              timestamp: new Date().toISOString(),
            },
          ],
        };

        return NextResponse.json({
          success: true,
          message: responseMsg,
          executionResult: result,
        });
      }

      return NextResponse.json(
        { success: false, error: `Unsupported tool confirmation: ${toolName}` },
        { status: 400 }
      );
    }

    // Action 2: Standard Conversational Message
    const parsedChat = AssistantChatSchema.safeParse(body);
    if (!parsedChat.success) {
      console.warn('Invalid assistant chat message payload:', parsedChat.error.format());
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid chat message payload.',
          details: parsedChat.error.issues,
        },
        { status: 400 }
      );
    }

    const { messages: rawMessages, conversationId, model, temperature } = parsedChat.data;
    const messages = rawMessages as Array<{
      role: 'user' | 'assistant' | 'system';
      content: string;
    }>;

    const orchestratorResult = await LifeAssistantOrchestrator.process({
      messages,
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
      id: `msg_${Date.now()}`,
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
          where: { id: conversationId, organizationId: user.organizationId },
        });
        if (existing) {
          const currentMsgs = Array.isArray(existing.messages) ? (existing.messages as unknown as AssistantMessage[]) : [];
          await db.conversation.update({
            where: { id: conversationId },
            data: {
              messages: [...currentMsgs, messages[messages.length - 1], assistantMsg] as unknown as object,
              revision: { increment: 1 },
            },
          });
        }
      }
    } catch (saveErr) {
      console.warn('Failed to auto-save conversation:', saveErr);
    }

    return NextResponse.json({
      success: true,
      message: assistantMsg,
      citations: orchestratorResult.citations,
      linkedRecords: orchestratorResult.linkedRecords,
      toolActivities: orchestratorResult.toolActivities,
      pendingConfirmation: orchestratorResult.pendingConfirmation,
      conversationId: targetConversationId,
    });
  } catch (error: unknown) {
    console.error('Life Assistant error:', error);
    return NextResponse.json(
      { success: false, error: 'Unable to process assistant request right now.' },
      { status: 500 }
    );
  }
}
