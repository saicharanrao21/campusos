import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export function parseKeyFromBase64(b64: string): Buffer {
  const key = Buffer.from(b64, 'base64');
  if (key.length !== 32) {
    throw new Error(`Expected 32-byte AES-256 key, received ${key.length} bytes`);
  }
  return key;
}

export function deriveKeyVersion(masterKey: Buffer, version: number): Buffer {
  if (version <= 1) {
    return masterKey;
  }
  return createHmac('sha256', masterKey).update(`campusos:kms:v${version}`).digest();
}

export function encryptField(plaintext: string, key: Buffer): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64')}.${tag.toString('base64')}.${encrypted.toString('base64')}`;
}

export function encryptVersionedField(plaintext: string, masterKey: Buffer, version: number): string {
  const derived = deriveKeyVersion(masterKey, version);
  const inner = encryptField(plaintext, derived);
  return version <= 1 ? inner : `v${version}:${inner}`;
}

export function decryptField(ciphertext: string, key: Buffer): string {
  let activeKey = key;
  let inner = ciphertext;

  const versionMatch = /^v(\d+):(.+)$/.exec(ciphertext);
  if (versionMatch) {
    const version = Number(versionMatch[1]);
    inner = versionMatch[2] ?? '';
    activeKey = deriveKeyVersion(key, version);
  }

  const parts = inner.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed encrypted field payload');
  }
  const [ivB64, tagB64, dataB64] = parts;
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error('Incomplete encrypted field payload');
  }
  const decipher = createDecipheriv('aes-256-gcm', activeKey, Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function verifyWebhookSignature(input: {
  payload: string | Buffer;
  signatureHex: string;
  secret: string;
  timestampSeconds?: number;
  maxAgeSeconds?: number;
  nowSeconds?: number;
}): boolean {
  if (input.timestampSeconds !== undefined) {
    const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
    const maxAge = input.maxAgeSeconds ?? 300;
    if (Math.abs(now - input.timestampSeconds) > maxAge) {
      return false;
    }
  }
  const expected = createHmac('sha256', input.secret).update(input.payload).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(input.signatureHex.toLowerCase(), 'utf8');
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}
