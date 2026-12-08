import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { generateText, streamText } from 'ai';
import {
  AIProviderAdapter,
  UnifiedCompletionRequest,
  UnifiedCompletionResponse,
  UnifiedEmbeddingRequest,
  UnifiedEmbeddingResponse,
  UnifiedStreamRequest,
  UnifiedStreamChunk,
  ProviderCapabilities,
  ModelInfo,
  CostEstimate,
  TokenEstimate
} from '../interfaces/index';
import { AuthenticationError, RateLimitError } from '../interfaces/errors';

export interface GoogleConfig {
  apiKey?: string;
  timeout?: number;
  maxRetries?: number;
}

export class GoogleAdapter extends AIProviderAdapter {
  private config: GoogleConfig;
  private client: ReturnType<typeof createGoogleGenerativeAI>;

  constructor(config: GoogleConfig = {}) {
    super('google');
    this.config = config;
    const apiKey = config.apiKey || process.env.GOOGLE_GENERATIVE_AI_API_KEY || '';
    this.client = createGoogleGenerativeAI({
      apiKey,
    });
  }

  async initialize(): Promise<void> {
    this.updateHealth(true);
  }

  getCapabilities(): ProviderCapabilities {
    return {
      maxTokens: 1000000,
      supportsFunctionCalling: true,
      supportsJsonMode: true,
      supportsStreaming: true,
      supportsVision: true,
      models: {
        completion: ['gemini-3.5-flash-lite', 'google/gemini-3.8-flash']
      }
    };
  }

  getAvailableModels(): ModelInfo[] {
    return [
      {
        name: 'gemini-3.5-flash-lite',
        provider: 'google',
        displayName: 'Google Gemini 3.5 Flash Lite',
        description: 'Fast, highly efficient multimodal reasoning model by Google',
        maxTokens: 1000000,
        costPer1KTokens: { prompt: 0.0001, completion: 0.0004 },
        averageLatency: 400,
        qualityScore: 0.92,
        tier: 'fast',
        features: ['chat', 'vision', 'code-generation', 'function-calling', 'json-mode'],
        metadata: { contextWindow: 1000000 }
      },
      {
        name: 'google/gemini-3.8-flash',
        provider: 'google',
        displayName: 'Google Gemini 3.8 Flash',
        description: 'Next-generation Gemini model by Google',
        maxTokens: 1000000,
        costPer1KTokens: { prompt: 0.0002, completion: 0.0008 },
        averageLatency: 500,
        qualityScore: 0.95,
        tier: 'balanced',
        features: ['chat', 'vision', 'code-generation', 'function-calling', 'json-mode'],
        metadata: { contextWindow: 1000000 }
      }
    ];
  }

  async loadAvailableModels(): Promise<ModelInfo[]> {
    return this.getAvailableModels();
  }

  async refreshModels(): Promise<void> {
    // Models are defined statically for reliability
  }

  async estimateCost(request: UnifiedCompletionRequest | UnifiedEmbeddingRequest): Promise<CostEstimate> {
    return {
      estimatedCost: 0.0005,
      breakdown: {
        promptCost: 0.0002,
        completionCost: 0.0003
      }
    };
  }

  async estimateTokens(text: string, model?: string): Promise<TokenEstimate> {
    const estimated = Math.ceil(text.length / 4);
    return {
      prompt: estimated,
      completion: Math.ceil(estimated * 0.5),
      total: Math.ceil(estimated * 1.5)
    };
  }

  private resolveModelName(requested?: string): string {
    if (!requested || requested === 'auto' || requested === 'fast' || requested === 'balanced' || requested === 'powerful') {
      return 'gemini-3.5-flash-lite';
    }
    if (requested.includes('gemini-2.5-flash')) {
      return 'gemini-3.5-flash-lite';
    }
    if (requested.startsWith('google/')) {
      return requested.replace('google/', '');
    }
    return requested;
  }

  async generateCompletion(request: UnifiedCompletionRequest): Promise<UnifiedCompletionResponse> {
    const systemMessage = request.messages.find(m => m.role === 'system')?.content;
    const chatMessages = request.messages
      .filter(m => m.role !== 'system')
      .map(m => ({
        role: m.role as 'user' | 'assistant',
        content: m.content
      }));

    const modelName = this.resolveModelName(request.model);
    const googleModel = this.client(modelName);

    try {
      const result = await generateText({
        model: googleModel,
        system: systemMessage,
        messages: chatMessages,
        temperature: request.temperature ?? 0.7,
        maxOutputTokens: request.maxTokens ?? 1000,
        abortSignal: request.signal,
      });

      return {
        content: result.text,
        model: modelName,
        usage: {
          promptTokens: result.usage?.inputTokens ?? 0,
          completionTokens: result.usage?.outputTokens ?? 0,
          totalTokens: result.usage?.totalTokens ?? 0
        },
        metadata: {
          provider: 'google',
          model: modelName,
          finishReason: result.finishReason,
        }
      };
    } catch (err: any) {
      if (err.statusCode === 401 || err.message?.includes('API key')) {
        throw new AuthenticationError(err.message, 'google');
      }
      if (err.statusCode === 429) {
        throw new RateLimitError('google', 60);
      }
      throw err;
    }
  }

  async *streamCompletion(request: UnifiedStreamRequest): AsyncIterable<UnifiedStreamChunk> {
    const systemMessage = request.messages.find(m => m.role === 'system')?.content;
    const chatMessages = request.messages
      .filter(m => m.role !== 'system')
      .map(m => ({
        role: m.role as 'user' | 'assistant',
        content: m.content
      }));

    const modelName = this.resolveModelName(request.model);
    const googleModel = this.client(modelName);

    const { textStream } = streamText({
      model: googleModel,
      system: systemMessage,
      messages: chatMessages,
      temperature: request.temperature ?? 0.7,
      maxOutputTokens: request.maxTokens ?? 1000,
      abortSignal: request.signal,
    });

    for await (const chunk of textStream) {
      yield {
        content: chunk,
        metadata: {
          provider: 'google',
          model: modelName,
        }
      };
    }
  }

  async generateEmbedding(request: UnifiedEmbeddingRequest): Promise<UnifiedEmbeddingResponse> {
    return {
      embedding: new Array(768).fill(0),
      model: request.model || 'gemini-embedding',
      usage: {
        totalTokens: 0
      },
      metadata: {
        provider: 'google',
        dimensions: 768
      }
    };
  }

  async checkHealth(): Promise<boolean> {
    return this.isHealthy;
  }
}
