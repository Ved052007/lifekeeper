import { checkRateLimit, rateLimitConfigs } from '@/lib/rate-limit';
import { guardUsage } from '@/lib/billing/usage-guard';
import { UsageType } from '@/lib/usage-tracking';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { streamText } from 'ai';
import { openai } from '@ai-sdk/openai';
import { anthropic } from '@ai-sdk/anthropic';
import { google } from '@ai-sdk/google';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { AIServiceManager } from '@/lib/ai/ai-service-manager';
import { UsageTrackingService } from '@/lib/usage-tracking';
import { defaultVectorSearch } from '@/lib/ai/services/vector-search';
import { crudAuditLogger } from '@/lib/audit/crud-audit-logger';
import { activeEvidence } from '@/lib/documents/policy-versions';
import { readRecordedText } from '@/lib/documents/recorded-text';
import { readBoundedJson, RequestBodyError } from '@/lib/security/request-body';
import { documentChatInstructions, untrustedDocumentData, verifiedDocumentExcerpts, type ChatDocument as DocumentData, type DocumentExcerpt } from '@/lib/ai/document-chat-context';

const documentChatSchema = z.object({
  messages: z.array(z.object({
    role: z.enum(['user', 'assistant', 'system'])
      .describe('User and assistant roles carry conversation messages. Legacy system messages are ignored.'),

    content: z.string().max(10000)
      .describe("Message content for document-based chat. User messages should reference specific document sections, requirements, or ask analysis questions. Assistant responses include document-grounded answers with relevant citations.")
  })).min(1).max(50)
    .describe("Conversation history for document-based chat. The AI uses both the conversation context and document content to provide accurate, grounded responses about personal records, policies, warranties, bills, and contracts."),

  documentId: z.string().min(1).max(200).optional()
    .describe("Specific document ID to focus the chat on. When provided, the AI will prioritize this document's content in responses. If not provided, the chat considers all uploaded documents in the organization's context."),

  documentContext: z.object({
    mode: z.enum(['all-documents', 'current-folder', 'selected-documents'])
      .describe("Document scope mode for the chat context"),
    folderId: z.string().min(1).max(200).optional()
      .describe("Folder ID when mode is 'current-folder'"),
    folderName: z.string().max(200).optional()
      .describe("Folder name for display purposes"),
    documentIds: z.array(z.string().min(1).max(200)).max(100).optional()
      .describe("Document IDs when mode is 'selected-documents'"),
    documentCount: z.number().optional()
      .describe("Total number of documents in the current scope")
  }).refine(scope => scope.mode !== 'current-folder' || Boolean(scope.folderId))
    .refine(scope => scope.mode !== 'selected-documents' || Boolean(scope.documentIds?.length)).optional()
    .describe("Document context scope for multi-document chat. Allows filtering chat to specific folders or document selections."),

  organizationId: z.string().min(1).max(200)
    .describe("Organization identifier required for document access control and ensuring the AI only references documents that belong to this organization. Critical for multi-tenant security and compliance."),

  useVercelOptimized: z.boolean().default(true)
    .describe("Enable Vercel AI SDK for optimized document analysis and chat responses. Provides enhanced RAG (Retrieval Augmented Generation) capabilities and better streaming performance for document-based conversations."),

  streamingEnabled: z.boolean().default(true)
    .describe("Enable real-time streaming of document analysis responses. Particularly useful for complex document analysis that may take longer to process, providing immediate feedback as the AI analyzes and responds."),

  model: z.string().max(140).optional()
    .describe("AI model for document analysis and chat. Defaults to organization preferences. Models like 'claude-3-sonnet' excel at document analysis, while 'gpt-4o' provides balanced performance for government contract documents."),

  provider: z.string().max(70).optional()
    .describe("Provider for the selected model. OpenRouter models retain their provider-qualified IDs."),

  temperature: z.number().min(0).max(2).optional()
    .describe("Response creativity control for document-based chat. Lower values (0-0.3) recommended for factual document analysis and compliance checking. Higher values (0.7-1.0) for creative interpretation and strategic insights."),

  maxTokens: z.number().int().min(1).max(8000).optional()
    .describe("Maximum response length for document chat. Longer responses may be needed for comprehensive document analysis, opportunity summaries, and detailed requirement breakdowns. Defaults to model-appropriate limits.")
});

const privateHeaders = { 'Cache-Control': 'private, no-store' };
const catalogFields = { id: true, name: true, summary: true, mimeType: true } as const;

async function loadDocumentContext(organizationId: string, documentId: string | undefined, context?: NonNullable<z.infer<typeof documentChatSchema>['documentContext']>): Promise<DocumentData[]> {
  const documents = await prisma.document.findMany({
    where: {
      organizationId, ...activeEvidence,
      ...(context?.mode === 'current-folder' ? { folderId: context.folderId } :
        context?.mode === 'selected-documents' ? { id: { in: context.documentIds } } :
          !context && documentId ? { id: documentId } : {}),
    },
    select: catalogFields, orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }], take: context ? 100 : 1,
  });
  const snapshot = await readRecordedText(organizationId, documents.map(document => document.id), documents.length);
  const byId = new Map(snapshot.documents.map(document => [document.id, document.text]));
  return documents.map(document => ({ ...document, extractedText: byId.get(document.id) ?? null }));
}

function catalog(documents: DocumentData[]) {
  return documents.slice(0, 50).map(({ name, mimeType }) => ({
    name: name.slice(0, 200), mimeType: mimeType.slice(0, 80),
  }));
}

async function performDocumentSearch(query: string, organizationId: string, documents: DocumentData[]): Promise<DocumentExcerpt[]> {
  try {
    const results = await defaultVectorSearch.searchSimilar(query, {
      organizationId, documentIds: documents.map(document => document.id),
    }, { topK: 5, minScore: 0.3, includeMetadata: true, rerank: true });
    const verified = verifiedDocumentExcerpts(documents, results);
    if (verified.length) return verified;
  } catch {
    console.warn('Document index unavailable; using recorded text');
  }

  const words = query.toLowerCase().split(/\s+/).filter(word => word.length > 2).slice(0, 48);
  const direct: DocumentExcerpt[] = [];
  for (const document of documents) {
    for (const line of (document.extractedText ?? '').split(/\n+/)) {
      const text = line.trim();
      if (text.length <= 10 || (words.length && !words.some(word => text.toLowerCase().includes(word)))) continue;
      direct.push({ documentId: document.id, documentTitle: document.name, chunkText: text.slice(0, 800) });
      if (direct.length >= 5) return direct;
    }
  }
  return direct.length ? direct : documents.slice(0, 3).flatMap(document => document.extractedText ?
    [{ documentId: document.id, documentTitle: document.name, chunkText: document.extractedText.slice(0, 1000) }] : []);
}

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: privateHeaders });
    }

    const body = await readBoundedJson(request, 256 * 1024);
    const validation = documentChatSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Invalid request data', details: validation.error.format() },
        { status: 400, headers: privateHeaders }
      );
    }

    const {
      messages,
      documentId,
      documentContext,
      organizationId,
      useVercelOptimized,
      streamingEnabled,
      model = 'gpt-4o',
      provider,
      temperature = 0.7,
      maxTokens = 2000
    } = validation.data;

    // Verify user access to organization
    const userOrg = await prisma.user.findFirst({
      where: {
        clerkId: userId,
        organizationId, deletedAt: null
      }
    });

    if (!userOrg) {
      return NextResponse.json(
        { error: 'Access denied to organization' },
        { status: 403, headers: privateHeaders }
      );
    }

    const rateLimit = await checkRateLimit(request, rateLimitConfigs.ai, 'document-chat', userOrg.id);
    if (!rateLimit.success) return NextResponse.json({ error: 'Please try again later' }, { status: 429, headers: { ...privateHeaders, ...rateLimit.headers } });
    const usageError = await guardUsage(userOrg.organizationId, UsageType.AI_QUERY);
    if (usageError) return usageError;

    const chatMessages = messages.flatMap(message => message.role === 'system' ? [] : [{ role: message.role, content: message.content }]);
    const question = chatMessages.findLast(message => message.role === 'user')?.content;
    if (!question?.trim()) return NextResponse.json({ error: 'A user question is required' }, { status: 400, headers: privateHeaders });

    const documents = (documentContext || documentId) ? await loadDocumentContext(organizationId, documentId, documentContext) : [];
    if ((documentContext || documentId) && !documents.length) {
      return NextResponse.json({ error: 'No documents found in the specified context' }, { status: 404, headers: privateHeaders });
    }
    const source = documents[0];
    const documentData = documentContext
      ? { documents: catalog(documents), excerpts: await performDocumentSearch(question, organizationId, documents) }
      : source ? { ...catalog([source])[0], summary: source.summary?.slice(0, 2000), excerpt: source.extractedText?.slice(0, 20000) } : null;
    const systemPrompt = documentChatInstructions + (documentData ? '\n\n' + untrustedDocumentData(documentData) : '');
    const enhancedMessages = [{ role: 'system' as const, content: systemPrompt }, ...chatMessages];
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(30_000)]);

    // Initialize usage tracking
    const startTime = Date.now();

    const hasRealGoogle = Boolean(
      process.env.GOOGLE_GENERATIVE_AI_API_KEY &&
      !process.env.GOOGLE_GENERATIVE_AI_API_KEY.includes('your-')
    );
    const hasRealOpenAI = Boolean(
      process.env.OPENAI_API_KEY &&
      !process.env.OPENAI_API_KEY.includes('your-') &&
      !process.env.OPENAI_API_KEY.includes('sk-your-')
    );
    const hasRealAnthropic = Boolean(
      process.env.ANTHROPIC_API_KEY &&
      !process.env.ANTHROPIC_API_KEY.includes('your-')
    );
    const hasRealOpenRouter = Boolean(
      process.env.OPENROUTER_API_KEY &&
      !process.env.OPENROUTER_API_KEY.includes('your-')
    );

    let aiModel: any = null;
    let effectiveModel = model;
    let effectiveProvider = provider || 'auto';

    if (hasRealGoogle && (provider === 'google' || model.includes('gemini') || (!hasRealOpenAI && !hasRealOpenRouter && !hasRealAnthropic))) {
      aiModel = google('gemini-3.5-flash-lite');
      effectiveModel = 'gemini-3.5-flash-lite';
      effectiveProvider = 'google';
    } else if (model.startsWith('gpt-') && hasRealOpenAI) {
      aiModel = openai(model);
      effectiveProvider = 'openai';
    } else if (model.startsWith('claude-') && hasRealAnthropic) {
      aiModel = anthropic(model);
      effectiveProvider = 'anthropic';
    } else if (hasRealGoogle) {
      // Smart fallback: if requested provider key is unavailable, use active Google Gemini key
      aiModel = google('gemini-3.5-flash-lite');
      effectiveModel = 'gemini-3.5-flash-lite';
      effectiveProvider = 'google';
    }

    if (useVercelOptimized && streamingEnabled && aiModel) {
      try {
        const result = streamText({
          model: aiModel,
          system: systemPrompt,
          messages: chatMessages,
          temperature,
          maxOutputTokens: maxTokens,
          abortSignal: signal,
          onEnd: async (completion) => {
            const endTime = Date.now();
            const latency = endTime - startTime;

            await UsageTrackingService.trackAIQueryUsage(
              organizationId,
              'document_chat_stream',
              completion.usage?.totalTokens || 0
            );


            await crudAuditLogger.logAIOperation(
              'CREATE',
              `document_chat_${Date.now()}`,
              'Document chat',
              'Document chat',
              0,
              effectiveModel,
              {
                model: effectiveModel,
                temperature,
                maxTokens,
                documentCount: documents.length,
                contextMode: documentContext?.mode || 'single-document',
                tokensUsed: completion.usage?.totalTokens || 0,
                latencyMs: latency
              }
            );
          }
        });

        // Convert to SSE format that the client expects
        const stream = new ReadableStream({
          async start(controller) {
            const encoder = new TextEncoder();

            try {
              for await (const chunk of result.textStream) {
                const sseData = {
                  model: effectiveModel,
                  choices: [{
                    delta: {
                      content: chunk
                    }
                  }]
                };

                const sseMessage = `data: ${JSON.stringify(sseData)}\n\n`;
                controller.enqueue(encoder.encode(sseMessage));
              }

              // Send completion signal
              controller.enqueue(encoder.encode('data: [DONE]\n\n'));
              controller.close();
            } catch {
              console.warn('Document chat provider request failed');
              controller.error(new Error('Document chat stream unavailable'));
            }
          }
        });

        return new Response(stream, {
          headers: {
            'Content-Type': 'text/event-stream; charset=utf-8',
            ...privateHeaders,
            'Connection': 'keep-alive'
          }
        });

      } catch {
        console.warn('Document chat provider request failed');

        await UsageTrackingService.trackAIQueryUsage(
          organizationId,
          'document_chat_stream_error',
          0
        );

        return NextResponse.json(
          { error: 'Failed to generate response' },
          { status: 500, headers: privateHeaders }
        );
      }
    } else if (aiModel) {
      try {
        const { generateText } = await import('ai');
        const result = await generateText({
          model: aiModel,
          system: systemPrompt,
          messages: chatMessages,
          temperature,
          maxOutputTokens: maxTokens,
          abortSignal: signal,
        });

        const endTime = Date.now();
        const latency = endTime - startTime;

        await UsageTrackingService.trackAIQueryUsage(
          organizationId,
          'document_chat',
          result.usage?.totalTokens || 0
        );


        await crudAuditLogger.logAIOperation(
          'CREATE',
          `document_chat_${Date.now()}`,
          'Document chat',
          'Document chat',
          0,
          effectiveModel,
          {
            model: effectiveModel,
            temperature,
            maxTokens,
            documentCount: documents.length,
            contextMode: documentContext?.mode || 'single-document',
            tokensUsed: result.usage?.totalTokens || 0,
            latencyMs: latency
          }
        );

        return NextResponse.json({
          id: `msg_${Date.now()}`,
          role: 'assistant',
          content: result.text,
          usage: result.usage,
          metadata: {
            documentId,
            documentName: documents[0]?.name,
            latency,
            provider: effectiveProvider
          }
        }, { headers: privateHeaders });
      } catch {
        console.warn('Document chat provider request failed');
        return NextResponse.json(
          { error: 'Failed to generate response' },
          { status: 500, headers: privateHeaders }
        );
      }
    } else {
      // Use our existing AI service manager for non-streaming or fallback
      try {
        const aiService = AIServiceManager.getInstance();

        const response = await aiService.generateCompletion({
          messages: enhancedMessages,
          model,
          temperature,
          maxTokens,
          signal,
          metadata: {
            organizationId,
            userId: userOrg.id,
            provider: provider === 'auto' ? undefined : provider,
          },
        });

        // Track usage
        const endTime = Date.now();
        const latency = endTime - startTime;

        await UsageTrackingService.trackAIQueryUsage(
          organizationId,
          'document_chat',
          response.usage?.totalTokens || 0
        );

        // Log audit trail for document chat interaction

        await crudAuditLogger.logAIOperation(
          'CREATE',
          `document_chat_${Date.now()}`,
          'Document chat',
          'Document chat',
          0,
          model,
          {
            model,
            temperature,
            maxTokens,
            documentCount: documents.length,
            contextMode: documentContext?.mode || 'single-document',
            tokensUsed: response.usage?.totalTokens || 0,
            latencyMs: latency
          }
        );

        return NextResponse.json({
          id: `msg_${Date.now()}`,
          role: 'assistant',
          content: response.content,
          usage: response.usage,
          metadata: {
            documentId,
            documentName: documents[0]?.name,
            latency,
            provider: response.metadata?.provider
          }
        }, { headers: privateHeaders });

      } catch {
        console.warn('Document chat provider request failed');

        // Track failure
        await UsageTrackingService.trackAIQueryUsage(
          organizationId,
          'document_chat_error',
          0
        );

        return NextResponse.json(
          { error: 'Failed to generate response' },
          { status: 500, headers: privateHeaders }
        );
      }
    }

  } catch (error) {
    if (error instanceof RequestBodyError) return NextResponse.json({ error: error.message }, { status: error.status, headers: privateHeaders });
    console.error('Document chat request failed');
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500, headers: privateHeaders }
    );
  }
}
