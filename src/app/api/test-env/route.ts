import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { isPlatformAdmin } from '@/lib/security/platform-admin'

export async function GET() {
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const { userId } = await auth()
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!isPlatformAdmin(userId)) {
    return NextResponse.json({ error: 'Platform administrator access required' }, { status: 403 })
  }

  return NextResponse.json({
    hasOpenAIKey: Boolean(process.env.OPENAI_API_KEY),
    hasGeminiKey: Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY),
    nodeEnv: process.env.NODE_ENV,
  })
}
