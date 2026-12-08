import crypto from 'crypto';

function getEncryptionKey(action: 'encrypt' | 'decrypt'): Buffer {
  const raw = process.env.ENCRYPTION_KEY;
  if (!raw || raw.length < 32) {
    throw new Error(
      action === 'encrypt'
        ? 'Unable to encrypt settings: ENCRYPTION_KEY must be configured (min 32 chars)'
        : 'Unable to decrypt settings: ENCRYPTION_KEY must be configured (min 32 chars)'
    );
  }
  return crypto.createHash('sha256').update(raw).digest();
}

export function isEncrypted(value: unknown): boolean {
  if (typeof value !== 'string' || !value) return false;
  const parts = value.split(':');
  if (parts.length === 3) {
    const [ivHex, tagHex, dataHex] = parts;
    return (
      /^[0-9a-f]{24}$/i.test(ivHex) &&
      /^[0-9a-f]{32}$/i.test(tagHex) &&
      dataHex.length > 0 &&
      /^[0-9a-f]+$/i.test(dataHex) &&
      dataHex.length % 2 === 0
    );
  }
  if (parts.length === 2) {
    const [ivHex, dataHex] = parts;
    return (
      /^[0-9a-f]{32}$/i.test(ivHex) &&
      dataHex.length > 0 &&
      /^[0-9a-f]+$/i.test(dataHex) &&
      dataHex.length % 2 === 0
    );
  }
  return false;
}

export function encrypt(text: string): string {
  if (!text) return '';
  const key = getEncryptionKey('encrypt');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decrypt(payload: string): string {
  if (!payload) return '';
  const parts = payload.split(':');
  if (parts.length !== 2 && parts.length !== 3) {
    return payload;
  }

  const key = getEncryptionKey('decrypt');

  try {
    if (parts.length === 3) {
      const [ivHex, tagHex, dataHex] = parts;
      if (
        !/^[0-9a-f]{24}$/i.test(ivHex) ||
        !/^[0-9a-f]{32}$/i.test(tagHex) ||
        !dataHex ||
        !/^[0-9a-f]+$/i.test(dataHex) ||
        dataHex.length % 2 !== 0
      ) {
        throw new Error('Malformed AES-GCM payload');
      }
      const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        key,
        Buffer.from(ivHex, 'hex')
      );
      decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
      const decrypted = Buffer.concat([
        decipher.update(Buffer.from(dataHex, 'hex')),
        decipher.final(),
      ]);
      return decrypted.toString('utf8');
    }

    // Legacy AES-256-CBC format: iv(16 bytes hex):ciphertext(hex)
    const [ivHex, dataHex] = parts;
    if (
      !/^[0-9a-f]{32}$/i.test(ivHex) ||
      !dataHex ||
      !/^[0-9a-f]+$/i.test(dataHex) ||
      dataHex.length % 2 !== 0
    ) {
      throw new Error('Malformed legacy AES-CBC payload');
    }
    const decipher = crypto.createDecipheriv(
      'aes-256-cbc',
      key,
      Buffer.from(ivHex, 'hex')
    );
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch (err) {
    throw new Error(
      `Unable to decrypt settings: ${err instanceof Error ? err.message : 'invalid ciphertext'}`
    );
  }
}

export function encryptSettings<T extends Record<string, any>>(
  settings: T,
  sensitiveFields: string[]
): T {
  const copy: Record<string, any> = { ...settings };
  for (const field of sensitiveFields) {
    if (typeof copy[field] === 'string' && copy[field]) {
      copy[field] = encrypt(copy[field]);
    }
  }
  return copy as T;
}

export function decryptSettings<T extends Record<string, any>>(
  settings: T,
  sensitiveFields: string[]
): T {
  const copy: Record<string, any> = { ...settings };
  for (const field of sensitiveFields) {
    if (typeof copy[field] === 'string' && copy[field]) {
      copy[field] = decrypt(copy[field]);
    }
  }
  return copy as T;
}

export function maskApiKey(key?: string | null): string {
  if (!key) return '';
  if (key.length <= 8) return '****';
  return `${key.slice(0, 4)}...${key.slice(-4)}`;
}
