/**
 * Test API Connection Endpoint
 *
 * Validates API keys by making test requests to providers
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { isPlatformAdmin } from '@/lib/security/platform-admin';
import { checkRateLimit } from '@/lib/rate-limit';

function isPrivateOrRestrictedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal'
  ) {
    return true;
  }
  // IPv4 private / loopback / link-local / metadata ranges
  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  }
  // IPv6 unique local / link-local
  if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80:')) {
    return true;
  }
  return false;
}

function validateAllowedProviderUrl(rawUrl: string, allowedSuffixes: string[]): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if (isPrivateOrRestrictedHost(parsed.hostname)) return null;
    const host = parsed.hostname.toLowerCase();
    const matchesAllowed = allowedSuffixes.some(
      suffix => host === suffix || host.endsWith(`.${suffix}`)
    );
    if (!matchesAllowed) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * POST /api/v1/settings/test-connection
 * Test connection to various API providers (platform administrators only)
 */
export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!isPlatformAdmin(userId)) {
      return NextResponse.json({ error: 'Platform administrator access required' }, { status: 403 });
    }

    const rateLimit = await checkRateLimit(
      request,
      { windowMs: 60000, maxRequests: 10 },
      'settings-test-connection'
    );
    if (!rateLimit.success) {
      return NextResponse.json({ error: 'Too many connection test requests' }, { status: 429 });
    }

    const body = await request.json();
    const { provider, credentials } = body;

    if (!provider || !credentials) {
      return NextResponse.json(
        { error: 'Provider and credentials are required' },
        { status: 400 }
      );
    }

    let testResult;

    switch (provider.toLowerCase()) {
      case 'openai':
        testResult = await testOpenAI(credentials);
        break;

      case 'openrouter':
        testResult = await testOpenRouter(credentials);
        break;

      case 'imagerouter':
        testResult = await testImageRouter(credentials);
        break;

      case 'supabase':
        testResult = await testSupabase(credentials);
        break;

      case 'pinecone':
        testResult = await testPinecone(credentials);
        break;

      case 'redis':
        testResult = await testRedis(credentials);
        break;

      case 'stripe':
        testResult = await testStripe(credentials);
        break;

      default:
        return NextResponse.json(
          { error: 'Unsupported provider' },
          { status: 400 }
        );
    }

    return NextResponse.json(testResult);
  } catch (error) {
    console.error('Error testing connection:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

/**
 * Test OpenAI API connection
 */
async function testOpenAI(credentials: { apiKey: string }) {
  try {
    const response = await fetch('https://api.openai.com/v1/models', {
      headers: {
        'Authorization': `Bearer ${credentials.apiKey}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(10000), // 10 second timeout
    });

    if (!response.ok) {
      const error = await response.json();
      return {
        success: false,
        error: error.error?.message || 'API key validation failed',
      };
    }

    const data = await response.json();
    return {
      success: true,
      message: 'OpenAI connection successful',
      details: {
        modelsAvailable: data.data?.length || 0,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Connection failed',
    };
  }
}

/**
 * Test OpenRouter API connection
 */
async function testOpenRouter(credentials: { apiKey: string }) {
  try {
    const response = await fetch('https://openrouter.ai/api/v1/models', {
      headers: {
        'Authorization': `Bearer ${credentials.apiKey}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      const error = await response.json();
      return {
        success: false,
        error: error.error?.message || 'API key validation failed',
      };
    }

    const data = await response.json();
    return {
      success: true,
      message: 'OpenRouter connection successful',
      details: {
        modelsAvailable: data.data?.length || 0,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Connection failed',
    };
  }
}

/**
 * Test ImageRouter API connection
 */
async function testImageRouter(credentials: { apiKey: string }) {
  try {
    const response = await fetch('https://api.imagerouter.io/v1/models', {
      headers: {
        'Authorization': `Bearer ${credentials.apiKey}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      const error = await response.json();
      return {
        success: false,
        error: error.error?.message || 'API key validation failed',
      };
    }

    const data = await response.json();
    return {
      success: true,
      message: 'ImageRouter connection successful',
      details: {
        modelsAvailable: data.data?.length || 0,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Connection failed',
    };
  }
}

/**
 * Test Supabase connection
 */
async function testSupabase(credentials: { url: string; anonKey: string }) {
  try {
    const parsedUrl = validateAllowedProviderUrl(credentials.url, ['supabase.co', 'supabase.in']);
    if (!parsedUrl) {
      return {
        success: false,
        error: 'Invalid Supabase URL. Only HTTPS *.supabase.co or *.supabase.in hosts are permitted.',
      };
    }

    const response = await fetch(`${parsedUrl.origin}/rest/v1/`, {
      headers: {
        'apikey': credentials.anonKey,
        'Content-Type': 'application/json',
      },
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok && response.status !== 404) {
      return {
        success: false,
        error: 'Supabase connection failed',
      };
    }

    return {
      success: true,
      message: 'Supabase connection successful',
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Connection failed',
    };
  }
}

/**
 * Test Pinecone connection
 */
async function testPinecone(credentials: { apiKey: string; environment: string }) {
  try {
    // Pinecone now uses a single API endpoint: https://api.pinecone.io
    const response = await fetch('https://api.pinecone.io/indexes', {
      headers: {
        'Api-Key': credentials.apiKey,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Pinecone API error:', response.status, errorText);
      return {
        success: false,
        error: `Pinecone API key validation failed (${response.status})`,
      };
    }

    const data = await response.json();
    return {
      success: true,
      message: 'Pinecone connection successful',
      details: {
        indexesAvailable: data.indexes?.length || 0,
      },
    };
  } catch (error) {
    console.error('Pinecone connection error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Connection failed',
    };
  }
}

/**
 * Test Redis connection
 */
async function testRedis(credentials: { url: string; token: string }) {
  try {
    const parsedUrl = validateAllowedProviderUrl(credentials.url, ['upstash.io']);
    if (!parsedUrl) {
      return {
        success: false,
        error: 'Invalid Redis URL. Only HTTPS *.upstash.io hosts are permitted.',
      };
    }

    // Upstash Redis REST API test
    const response = await fetch(`${parsedUrl.origin}/ping`, {
      headers: {
        'Authorization': `Bearer ${credentials.token}`,
      },
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      return {
        success: false,
        error: 'Redis connection failed',
      };
    }

    const data = await response.json();
    return {
      success: true,
      message: 'Redis connection successful',
      details: {
        response: data.result,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Connection failed',
    };
  }
}

/**
 * Test Stripe connection
 */
async function testStripe(credentials: { secretKey: string }) {
  try {
    // Test Stripe API by fetching account info
    const response = await fetch('https://api.stripe.com/v1/account', {
      headers: {
        'Authorization': `Bearer ${credentials.secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      const error = await response.json();
      return {
        success: false,
        error: error.error?.message || 'Stripe API key validation failed',
      };
    }

    const data = await response.json();
    return {
      success: true,
      message: 'Stripe connection successful',
      details: {
        accountId: data.id,
        country: data.country,
        currency: data.default_currency,
        chargesEnabled: data.charges_enabled,
        payoutsEnabled: data.payouts_enabled,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Connection failed',
    };
  }
}
