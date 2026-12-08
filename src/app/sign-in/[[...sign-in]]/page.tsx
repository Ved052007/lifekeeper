import { SignIn } from '@clerk/nextjs'
import type { Metadata } from 'next'
import { AuthFrame, clerkArchiveAppearance } from '@/components/layout/auth-frame'

export const metadata: Metadata = {
  title: 'Sign in to Lifekeeper | Lifekeeper',
}

export default function Page() {
  return (
    <AuthFrame title="Sign in to Lifekeeper">
      <SignIn appearance={clerkArchiveAppearance} />
    </AuthFrame>
  )
}
