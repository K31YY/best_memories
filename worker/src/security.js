// Web Crypto helpers: PBKDF2 password hashing and HS256 JWTs. Everything uses
// the built-in crypto.subtle API so no native modules are needed on Workers.

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function bytesToBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

export function base64ToBytes(value) {
  const binary = atob(String(value));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function bytesToBase64Url(bytes) {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlToBytes(value) {
  const normalized = String(value).replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return base64ToBytes(padded);
}

/** Random hex token used for CSRF cookies. */
export function randomToken(byteLength = 32) {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function derivePbkdf2(password, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(String(password)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, key, 256);
  return new Uint8Array(bits);
}

/** Hashes a password as `pbkdf2-sha256$<iterations>$<salt>$<hash>`. */
export async function hashPassword(password, iterations) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derivePbkdf2(password, salt, iterations);
  return `pbkdf2-sha256$${iterations}$${bytesToBase64(salt)}$${bytesToBase64(hash)}`;
}

/** Verifies a password against a stored PBKDF2 hash in constant time. */
export async function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2-sha256') return false;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 1) return false;
  const expected = base64ToBytes(parts[3]);
  const actual = await derivePbkdf2(password, base64ToBytes(parts[2]), iterations);
  if (expected.length !== actual.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) diff |= expected[i] ^ actual[i];
  return diff === 0;
}

function importHmacKey(secret) {
  return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function signAccessToken(user, config) {
  const now = Math.floor(Date.now() / 1000);
  const header = bytesToBase64Url(encoder.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const payload = bytesToBase64Url(
    encoder.encode(JSON.stringify({ sub: user.id, role: user.role, iat: now, exp: now + config.jwtTtlSeconds }))
  );
  const data = `${header}.${payload}`;
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', await importHmacKey(config.jwtSecret), encoder.encode(data)));
  return `${data}.${bytesToBase64Url(signature)}`;
}

export async function verifyAccessToken(token, config) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) throw new Error('Malformed token');
  const [header, payload, signature] = parts;
  const valid = await crypto.subtle.verify(
    'HMAC',
    await importHmacKey(config.jwtSecret),
    base64UrlToBytes(signature),
    encoder.encode(`${header}.${payload}`)
  );
  if (!valid) throw new Error('Invalid signature');
  const claims = JSON.parse(decoder.decode(base64UrlToBytes(payload)));
  if (!claims || typeof claims !== 'object' || !claims.sub) throw new Error('Invalid payload');
  if (claims.exp && claims.exp * 1000 <= Date.now()) throw new Error('Token expired');
  return claims;
}
