import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isEnabled = process.env.DOCLING_ENABLED === 'true';

if (!isEnabled) {
  console.log('ℹ️  DOCLING_ENABLED is not set to true. Skipping Docling Python microservice.');
  console.log('   The application will use built-in Node.js processors (pdf-parse, mammoth, exceljs, tesseract).');
  // Keep process alive without consuming resources so concurrently doesn't mark it failed
  setInterval(() => {}, 60000);
} else {
  console.log('🚀 Starting Docling Document Processing Service...');
  const isWindows = process.platform === 'win32';
  const pythonCmd = isWindows ? 'python' : 'python3';

  const child = spawn(pythonCmd, ['main.py'], {
    cwd: __dirname,
    stdio: 'inherit',
    shell: isWindows,
    env: {
      ...process.env,
      PORT: process.env.PORT || '8001',
      HOST: process.env.HOST || '0.0.0.0',
    },
  });

  child.on('error', (err) => {
    console.error('❌ Failed to start Docling service:', err.message);
    console.error('   Ensure Python 3.11+ and dependencies from requirements.txt are installed.');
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
