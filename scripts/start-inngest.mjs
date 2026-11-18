import { spawn } from 'node:child_process';

const NEXT_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
const INNGEST_ENDPOINT = `${NEXT_URL}/api/inngest`;

async function isNextReady() {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(INNGEST_ENDPOINT, { signal: controller.signal });
    clearTimeout(timeout);
    return res.status < 500;
  } catch {
    return false;
  }
}

async function main() {
  console.log('⏳ Waiting for Next.js endpoint to be ready at', INNGEST_ENDPOINT);

  const maxAttempts = 30;
  for (let i = 1; i <= maxAttempts; i++) {
    if (await isNextReady()) {
      console.log('✅ Next.js Inngest endpoint is ready!');
      break;
    }
    if (i === maxAttempts) {
      console.log('⚠️ Next.js not ready after 30 seconds, starting Inngest Dev Server anyway...');
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  console.log('🚀 Starting Inngest Dev Server...');
  const isWindows = process.platform === 'win32';
  const cmd = isWindows ? 'npx.cmd' : 'npx';
  const args = ['inngest-cli@latest', 'dev', '-u', INNGEST_ENDPOINT];

  const child = spawn(cmd, args, {
    stdio: 'inherit',
    shell: isWindows,
  });

  child.on('error', (err) => {
    console.error('❌ Failed to start Inngest Dev Server:', err.message);
  });

  process.on('SIGINT', () => {
    child.kill('SIGINT');
    process.exit(0);
  });

  process.on('SIGTERM', () => {
    child.kill('SIGTERM');
    process.exit(0);
  });
}

main();
