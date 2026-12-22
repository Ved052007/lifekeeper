import { SimpleAIClient } from '@/lib/ai/services/simple-ai-client'

const client = new SimpleAIClient()
const request = { model: 'openai/gpt-4o-mini', messages: [{ role: 'user' as const, content: 'private fixture' }] }
const original = process.env
beforeEach(() => { process.env = { ...original } })
afterEach(() => { process.env = original; jest.restoreAllMocks() })

test('missing provider credentials never fall back to another account or model', async () => {
  const fetcher = jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('unexpected call'))
  delete process.env.OPENAI_API_KEY
  await expect(client.generateCompletion(request)).rejects.toThrow('not configured')
  process.env.OPENAI_API_KEY = 'fixture'
  delete process.env.OPENROUTER_API_KEY
  await expect(client.generateCompletion({ ...request, model: 'anthropic/claude-3-haiku' })).rejects.toThrow('not configured')
  await expect(client.generateCompletion({ ...request, model: 'other' })).rejects.toThrow('Unsupported')
  expect(fetcher).not.toHaveBeenCalled()
})

test('analysis preserves zero temperature and omits unreported costs', async () => {
  const fetcher = jest.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({
    choices: [{ message: { content: 'ok' } }], usage: { prompt_tokens: 4, completion_tokens: 2, total_tokens: 6 },
  }))
  const result = await client.generateCompletion({ ...request, temperature: 0 })
  expect(fetcher.mock.calls[0][0]).toBe('https://api.openai.com/v1/chat/completions')
  expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toMatchObject({ temperature: 0, model: 'gpt-4o-mini' })
  expect(result.usage?.totalTokens).toBe(6)
  expect(result.cost).toBeUndefined()
})

test('private errors and malformed responses stay out of diagnostics, cancellation stops dispatch', async () => {
  const logs = jest.spyOn(console, 'error').mockImplementation(() => undefined)
  const fetcher = jest.spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(new Response('private fixture', { status: 503 }))
    .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: null } }] }))
    .mockRejectedValueOnce(new Error('private fixture'))
  await expect(client.generateCompletion(request)).rejects.toThrow(/^Document analysis provider returned HTTP 503$/)
  await expect(client.generateCompletion(request)).rejects.toThrow('Invalid document analysis response')
  await expect(client.generateCompletion(request)).rejects.toThrow(/^Document analysis provider is unavailable$/)
  await expect(client.generateCompletion({ ...request, signal: AbortSignal.abort() })).rejects.toMatchObject({ name: 'AbortError' })
  expect(fetcher).toHaveBeenCalledTimes(3)
  expect(logs).not.toHaveBeenCalled()
})
