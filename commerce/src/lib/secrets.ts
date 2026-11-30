// Hashing for codes and session tokens, and encryption for vendors' own Paystack keys.
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

export const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');
export const token = (bytes = 32) => randomBytes(bytes).toString('base64url');

// 6 digits, uniformly random.
export const sixDigits = () => String(randomInt(0, 1_000_000)).padStart(6, '0');

// Codes people read out: no 0/O, 1/I/L.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export function readableCode(length = 6): string {
  let out = '';
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(0, ALPHABET.length)];
  return out;
}

export function sameText(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// AES-256-GCM. Stored as base64url "iv.tag.ciphertext".
export function encrypt(key: Buffer, plain: string): string {
  const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map(b => b.toString('base64url')).join('.');
}
export function decrypt(key: Buffer, stored: string): string {
  const [iv, tag, body] = stored.split('.').map(s => Buffer.from(s, 'base64url'));
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8');
}

// Paystack signs webhooks with HMAC-SHA512 of the raw body, keyed by the account's secret key.
export function paystackSignatureOk(secret: string, rawBody: string, signature: string | undefined): boolean {
  if (!signature) return false;
  const expected = createHmac('sha512', secret).update(rawBody).digest('hex');
  return sameText(expected, signature);
}
