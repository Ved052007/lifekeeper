import { SignUp } from '@clerk/nextjs'
import type { Metadata } from 'next'
import { AuthFrame, clerkArchiveAppearance } from '@/components/layout/auth-frame'

export const metadata: Metadata = {
  title: 'Create your vault | Lifekeeper',
}

export default function Page() {
  return (
    <AuthFrame title="Create your vault">
      <SignUp appearance={clerkArchiveAppearance} />
    </AuthFrame>
  )
}
