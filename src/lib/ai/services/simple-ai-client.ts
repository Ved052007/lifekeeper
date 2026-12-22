import { z } from 'zod'

export interface SimpleAIRequest {
  model: string
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
  maxTokens?: number
  temperature?: number
  signal?: AbortSignal
}

export interface SimpleAIResponse {
  content: string
  model: string
  usage?: { promptTokens: number; completionTokens: number; totalTokens: number }
  cost?: number
}

const completion = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string().min(1) }) })).min(1),
  model: z.string().optional(),
  usage: z.object({
    prompt_tokens: z.number().int().nonnegative(),
    completion_tokens: z.number().int().nonnegative(),
    total_tokens: z.number().int().nonnegative(),
    cost: z.number().nonnegative().optional(),
  }).nullish(),
})

// Legacy document analyzers use this client. Never send another provider's credential
// or silently change a model when its intended destination is unavailable.
export class SimpleAIClient {
  async generateCompletion(request: SimpleAIRequest): Promise<SimpleAIResponse> {
    const direct = /^(?:openai\/)?gpt-/.test(request.model)
    const routed = /^(?:anthropic\/|deepseek\/|meta-llama\/|claude-|deepseek-|llama-)/.test(request.model)
    if (!direct && !routed) throw new Error('Unsupported document analysis model')
    const key = direct ? process.env.OPENAI_API_KEY : process.env.OPENROUTER_API_KEY
    if (!key) throw new Error('Document analysis provider is not configured')
    const endpoint = direct ? 'https://api.openai.com/v1' : 'https://openrouter.ai/api/v1'
    const model = direct ? request.model.replace(/^openai\//, '') : request.model
    const timeout = AbortSignal.timeout(120_000)
    const signal = request.signal ? AbortSignal.any([timeout, request.signal]) : timeout
    signal.throwIfAborted()
    const headers: Record<string, string> = {
      Authorization: 'Bearer ' + key, 'Content-Type': 'application/json',
    }
    if (!direct) {
      headers['HTTP-Referer'] = 'https://lifekeeper.app'
      headers['X-Title'] = 'Lifekeeper'
    }

    const response = await fetch(endpoint + '/chat/completions', {
      method: 'POST', headers, signal, redirect: 'error',
      body: JSON.stringify({
        model, messages: request.messages, max_tokens: request.maxTokens ?? 4000,
        temperature: request.temperature ?? 0.3, stream: false,
      }),
    }).catch(() => {
      signal.throwIfAborted()
      throw new Error('Document analysis provider is unavailable')
    })
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined)
      throw new Error(response.status === 429 ? 'Document analysis provider rate limit exceeded'
        : 'Document analysis provider returned HTTP ' + response.status)
    }
    const parsed = completion.safeParse(await response.json().catch(() => null))
    signal.throwIfAborted()
    if (!parsed.success) throw new Error('Invalid document analysis response')
    const { usage, choices } = parsed.data
    return {
      content: choices[0].message.content,
      model: parsed.data.model ?? model,
      usage: usage ? {
        promptTokens: usage.prompt_tokens, completionTokens: usage.completion_tokens,
        totalTokens: usage.total_tokens,
      } : undefined,
      cost: usage?.cost,
    }
  }
}

export const simpleAIClient = new SimpleAIClient()
