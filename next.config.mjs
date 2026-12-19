import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
function clerkFrontendOrigin(key) {
  const match = /^pk_(test|live)_([A-Za-z0-9+/]+={0,2})$/.exec(key ?? '');
  if (!match || key.includes('placeholder') || key.includes('xxxxx')) return null;
  const [, mode, encoded] = match;
  const decoded = Buffer.from(encoded, 'base64').toString('utf8');
  // Buffer accepts malformed base64. Only accept canonical keys, with or without padding.
  const canonical = Buffer.from(decoded).toString('base64');
  if (encoded !== canonical && encoded !== canonical.replace(/=+$/, '')) return null;
  if (!decoded.endsWith('$')) return null;
  const host = decoded.slice(0, -1);
  if (host.length > 253 || !/\.[a-z]{2,63}$/i.test(host)) return null;
  if (!host.split('.').every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))) return null;
  if (mode === 'live' && /(^|\.)(clerk\.accounts\.dev|clerk\.dev|lcl\.dev)$/i.test(host)) return null;
  return `https://${host.toLowerCase()}`;
}
function isValidClerkSecretKey(key) {
  if (!key || !/^sk_(test|live)_/.test(key)) return false;
  if (key.includes('your_clerk_') || key.includes('placeholder') || key.includes('xxxxx')) return false;
  return key.length > 16;
}

const clerkOrigin = clerkFrontendOrigin(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) ?? '';
const hasClerkKeys = Boolean(
  clerkOrigin &&
  isValidClerkSecretKey(process.env.CLERK_SECRET_KEY) &&
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY.split('_')[1] === process.env.CLERK_SECRET_KEY.split('_')[1]
);
if (process.env.NODE_ENV === 'production' && !hasClerkKeys) {
  throw new Error('Configure matching Clerk publishable and secret keys before building or starting Lifekeeper.');
}
const clerkProxyUrl = process.env.NEXT_PUBLIC_CLERK_PROXY_URL;
if (clerkProxyUrl) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '');
  if (!hasClerkKeys || !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY.startsWith('pk_live_') ||
      !appUrl?.startsWith('https://') || new URL(appUrl).origin !== appUrl ||
      clerkProxyUrl !== appUrl + '/__clerk') {
    throw new Error('Clerk proxy requires live keys and the HTTPS app origin followed by /__clerk.');
  }
}

const useClerkStubs = process.env.NODE_ENV !== 'production' && !hasClerkKeys;
const ocrWasm = ['node_modules/tesseract.js-core/*.wasm'];

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  typescript: {
    ignoreBuildErrors: false,
    tsconfigPath: 'tsconfig.build.json',
  },
  typedRoutes: true,
  // Tesseract loads its Node worker at runtime. ExcelJS has optional S3 support through unzipper.
  serverExternalPackages: ['swagger-jsdoc', 'pdf-parse', 'tesseract.js', 'exceljs'],
  outputFileTracingIncludes: {
    '/api/inngest': ocrWasm,
    '/api/v1/file-processing': ocrWasm,
    '/api/v1/documents/upload': ocrWasm,
    '/api/v1/documents/\\[id\\]/intelligence': ocrWasm,
    '/api/v1/documents/\\[id\\]/process/basic': ocrWasm,
  },
  experimental: {
    optimizeCss: process.env.NODE_ENV === 'production',
    optimizePackageImports: [
      'lucide-react',
      'recharts',
      'date-fns',
      '@radix-ui/react-dialog',
      '@radix-ui/react-popover',
      '@radix-ui/react-dropdown-menu',
      '@radix-ui/react-select',
      '@radix-ui/react-tabs',
      '@radix-ui/react-tooltip',
    ],
  },
  turbopack: {
    resolveAlias: {
      ...(useClerkStubs
        ? {
            '@clerk/nextjs/server': './src/lib/stubs/clerk-server.ts',
            '@clerk/nextjs': './src/lib/stubs/clerk-client.tsx',
          }
        : {}),
      fs: { browser: './src/lib/stubs/empty-module.ts' },
      net: { browser: './src/lib/stubs/empty-module.ts' },
      dns: { browser: './src/lib/stubs/empty-module.ts' },
      tls: { browser: './src/lib/stubs/empty-module.ts' },
      child_process: { browser: './src/lib/stubs/empty-module.ts' },
    },
  },
  // Optimize CSS loading to reduce preload warnings
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production',
  },
  webpack: (config, { isServer, dev }) => {
    if (useClerkStubs) {
      config.resolve.alias = {
        ...config.resolve.alias,
        '@clerk/nextjs/server': path.resolve(__dirname, 'src/lib/stubs/clerk-server.ts'),
        '@clerk/nextjs': path.resolve(__dirname, 'src/lib/stubs/clerk-client.tsx'),
      };
    }

    // Fix Node.js modules not available in browser
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        dns: false,
        tls: false,
        child_process: false,
        'mock-aws-s3': false,
        'aws-sdk': false,
        'nock': false,
      };
    }

    // Ignore heavy directories when watching in webpack dev mode (avoid CPU-heavy polling)
    if (dev) {
      config.watchOptions = {
        ...config.watchOptions,
        aggregateTimeout: 300,
        ignored: [
          '**/node_modules/**',
          '**/.git/**',
          '**/.next/**',
          '**/dist/**',
          '**/build/**',
          '**/.vercel/**',
          '**/.cache/**',
          '**/.playwright-cli/**',
        ],
      };
    }

    return config;
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Permissions-Policy',
            value: 'payment=*, camera=(), microphone=(), geolocation=(), fullscreen=*',
          },
          {
            key: 'Content-Security-Policy',
            value: [
              `default-src 'self'`,
              `script-src 'self' 'unsafe-inline' 'unsafe-eval' ${clerkOrigin} https://*.protect.clerk.com https://js.stripe.com https://www.google.com https://www.gstatic.com https://www.recaptcha.net https://hcaptcha.com https://*.hcaptcha.com https://challenges.cloudflare.com https://assets.turnstile.com https://cdnjs.cloudflare.com https://unpkg.com http://unpkg.com https://va.vercel-scripts.com`,
              `script-src-elem 'self' 'unsafe-inline' ${clerkOrigin} https://*.protect.clerk.com https://js.stripe.com https://www.google.com https://www.gstatic.com https://www.recaptcha.net https://hcaptcha.com https://*.hcaptcha.com https://challenges.cloudflare.com https://assets.turnstile.com https://cdnjs.cloudflare.com https://unpkg.com http://unpkg.com https://va.vercel-scripts.com`,
              `worker-src 'self' blob: https://cdnjs.cloudflare.com https://unpkg.com http://unpkg.com`,
              `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com ${clerkOrigin} https://cdnjs.cloudflare.com`,
              `font-src 'self' https://fonts.gstatic.com https://cdnjs.cloudflare.com`,
              `img-src 'self' data: https: blob: https://*.gettyimages.com https://*.shutterstock.com https://*.unsplash.com`,
              `media-src 'self' blob: data: https:`,
              `connect-src 'self' ${clerkOrigin} https://*.protect.clerk.com:* https://clerk-telemetry.com https://api.stripe.com https://*.stripe.com https://r.stripe.com https://billing.stripe.com ws://localhost:* http://localhost:* https://www.google.com https://www.gstatic.com https://www.recaptcha.net https://hcaptcha.com https://*.hcaptcha.com https://challenges.cloudflare.com https://assets.turnstile.com https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://unpkg.com http://unpkg.com https://va.vercel-scripts.com https://vitals.vercel-insights.com`,
              `frame-src 'self' blob: data: https://js.stripe.com https://checkout.stripe.com https://*.stripe.com ${clerkOrigin} https://*.protect.clerk.com https://www.google.com https://www.gstatic.com https://www.recaptcha.net https://hcaptcha.com https://*.hcaptcha.com https://challenges.cloudflare.com https://view.officeapps.live.com https://docs.google.com https://www.youtube.com https://youtube.com https://player.vimeo.com https://vimeo.com https://www.dailymotion.com https://dailymotion.com https://fast.wistia.net https://wistia.com https://www.loom.com https://loom.com https://player.twitch.tv https://twitch.tv https://www.instagram.com https://instagram.com https://www.tiktok.com https://tiktok.com https://cdn.openai.com`,
              `object-src 'self' blob: data: https://*.gov https://*.mil`,
              `base-uri 'self'`,
              `form-action 'self'`,
            ].join('; '),
          },
        ],
      },
    ];
  },
}

export default nextConfig
