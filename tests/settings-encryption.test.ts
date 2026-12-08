import { encrypt, decrypt, encryptSettings, decryptSettings, isEncrypted } from '@/lib/encryption';
import crypto from 'crypto';

const previous = process.env.ENCRYPTION_KEY;
beforeEach(() => { process.env.ENCRYPTION_KEY = 'unit-test-encryption-key-with-32-characters'; });
afterAll(() => { if (previous === undefined) delete process.env.ENCRYPTION_KEY; else process.env.ENCRYPTION_KEY = previous; });

test('only explicitly sensitive settings are encrypted, with round-trip preservation', () => {
  const input = { apiKey: 'secret-value', endpoint: 'https://example.test', enabled: true };
  const encrypted = encryptSettings(input, ['apiKey']);
  expect(encrypted.apiKey).not.toBe(input.apiKey); expect(encrypted.endpoint).toBe(input.endpoint);
  expect(decryptSettings(encrypted, ['apiKey'])).toEqual(input);
});

test('encryption produces authenticated AES-256-GCM format with 3 parts (iv:tag:ciphertext)', () => {
  const encrypted = encrypt('my-super-secret-key');
  const parts = encrypted.split(':');
  expect(parts.length).toBe(3);
  expect(parts[0].length).toBe(24); // 12 bytes IV in hex = 24 chars
  expect(parts[1].length).toBe(32); // 16 bytes GCM auth tag in hex = 32 chars
  expect(decrypt(encrypted)).toBe('my-super-secret-key');
  expect(isEncrypted(encrypted)).toBe(true);
});

test('ciphertext tampering is detected and rejected by GCM authentication tag', () => {
  const encrypted = encrypt('sensitive-configuration-data');
  const [iv, tag, ciphertext] = encrypted.split(':');
  // Tamper with ciphertext by altering last character
  const tamperedChar = ciphertext.slice(-1) === 'a' ? 'b' : 'a';
  const tamperedCiphertext = ciphertext.slice(0, -1) + tamperedChar;
  const tamperedPayload = `${iv}:${tag}:${tamperedCiphertext}`;

  expect(() => decrypt(tamperedPayload)).toThrow('Unable to decrypt settings');
});

test('auth tag tampering is detected and rejected', () => {
  const encrypted = encrypt('sensitive-configuration-data');
  const [iv, tag, ciphertext] = encrypted.split(':');
  // Flip the first hex digit so the authentication tag always changes.
  const tamperedTag = (tag[0] === '0' ? '1' : '0') + tag.slice(1);
  const tamperedPayload = `${iv}:${tamperedTag}:${ciphertext}`;

  expect(() => decrypt(tamperedPayload)).toThrow('Unable to decrypt settings');
});

test('backward compatibility: legacy AES-256-CBC ciphertexts decrypt successfully without data loss', () => {
  // Generate a valid legacy AES-256-CBC ciphertext
  const legacyIv = crypto.randomBytes(16);
  const key = crypto.createHash('sha256').update('unit-test-encryption-key-with-32-characters').digest();
  const cipher = crypto.createCipheriv('aes-256-cbc', key, legacyIv);
  let legacyEncrypted = cipher.update('legacy-secret-api-token', 'utf8', 'hex');
  legacyEncrypted += cipher.final('hex');
  const legacyPayload = `${legacyIv.toString('hex')}:${legacyEncrypted}`;

  expect(isEncrypted(legacyPayload)).toBe(true);
  expect(decrypt(legacyPayload)).toBe('legacy-secret-api-token');
});

test('encryption cannot silently store plaintext without a configured key', () => {
  delete process.env.ENCRYPTION_KEY;
  expect(() => encrypt('secret-value')).toThrow('Unable to encrypt settings');
});

test('corrupt encrypted values are errors instead of being returned as decrypted secrets', () => {
  expect(() => decrypt('abcd:abcdef')).toThrow('Unable to decrypt settings');
  expect(() => decrypt('abcd:abcdef:123456')).toThrow('Unable to decrypt settings');
});
