import crypto from 'crypto';

export async function hashSharePassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export async function verifySharePassword(
  password: string,
  storedHash: string
): Promise<boolean> {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function isShareActive(share: any): boolean {
  if (!share || !share.isShared || !share.expiresAt) return false;
  const expiry = new Date(share.expiresAt).getTime();
  if (!Number.isFinite(expiry) || expiry <= Date.now()) {
    return false;
  }
  return true;
}
