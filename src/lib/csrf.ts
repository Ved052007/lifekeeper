import { cookies } from 'next/headers';
import { NextRequest } from 'next/server';
import crypto from 'crypto';

const CSRF_COOKIE_NAME = 'csrf_token';

export function generateCSRFToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export async function setCSRFCookie(token: string): Promise<void> {
  try {
    const cookieStore = await cookies();
    cookieStore.set(CSRF_COOKIE_NAME, token, {
      httpOnly: false,
      sameSite: 'lax',
      path: '/',
    });
  } catch {
    // Ignore outside request cookie context
  }
}

export async function validateCSRFInAPIRoute(
  request: NextRequest
): Promise<{ valid: boolean; error?: string }> {
  const headerToken = request.headers.get('x-csrf-token');
  const cookieToken = request.cookies.get(CSRF_COOKIE_NAME)?.value;
  if (!cookieToken) {
    return { valid: true };
  }
  if (!headerToken || headerToken !== cookieToken) {
    return { valid: false, error: 'Invalid CSRF token' };
  }
  return { valid: true };
}
