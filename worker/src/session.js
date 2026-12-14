// Cookie sessions: httpOnly JWT cookie + readable CSRF cookie, matching the
// Express middleware contract the React client already speaks.

import { ApiError, getConfig, isSecureRequest, serializeCookie } from './http.js';
import { randomToken, verifyAccessToken } from './security.js';
import { getDB } from './db.js';

const SEVEN_DAYS = 7 * 24 * 60 * 60;

export function ensureCsrfCookie(ctx) {
  const config = getConfig(ctx.env);
  const existing = ctx.cookies[config.csrfCookieName];
  if (existing) return existing;
  const token = randomToken(32);
  ctx.setCookies.push(
    serializeCookie(config.csrfCookieName, token, {
      maxAge: SEVEN_DAYS,
      httpOnly: false,
      secure: isSecureRequest(ctx),
      domain: config.cookieDomain,
    })
  );
  return token;
}

export function setAuthCookies(ctx, token) {
  const config = getConfig(ctx.env);
  const maxAge = config.jwtTtlSeconds || SEVEN_DAYS;
  const secure = isSecureRequest(ctx);
  ctx.setCookies.push(
    serializeCookie(config.cookieName, token, { maxAge, httpOnly: true, secure, domain: config.cookieDomain })
  );
  ctx.setCookies.push(
    serializeCookie(config.csrfCookieName, randomToken(32), {
      maxAge,
      httpOnly: false,
      secure,
      domain: config.cookieDomain,
    })
  );
}

export function clearAuthCookies(ctx) {
  const config = getConfig(ctx.env);
  const secure = isSecureRequest(ctx);
  const base = { maxAge: 0, secure, domain: config.cookieDomain };
  ctx.setCookies.push(serializeCookie(config.cookieName, '', { ...base, httpOnly: true }));
  ctx.setCookies.push(serializeCookie(config.csrfCookieName, '', { ...base, httpOnly: false }));
}

function extractToken(ctx) {
  const config = getConfig(ctx.env);
  const cookieToken = ctx.cookies[config.cookieName];
  if (cookieToken) return cookieToken;
  const header = ctx.request.headers.get('authorization') || '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim() || null;
  return null;
}

/** Resolves the signed-in user row from the cookie/Bearer token, or null. */
export async function optionalUserRow(ctx) {
  const token = extractToken(ctx);
  if (!token) return null;
  try {
    const claims = await verifyAccessToken(token, getConfig(ctx.env));
    const row = await getDB(ctx.env).prepare('SELECT * FROM users WHERE id = ?').bind(claims.sub).first();
    return row || null;
  } catch {
    return null;
  }
}

/** Requires a valid session; throws the same 401 messages the Express guard used. */
export async function requireAuth(ctx) {
  const token = extractToken(ctx);
  if (!token) throw ApiError.unauthorized();

  let claims;
  try {
    claims = await verifyAccessToken(token, getConfig(ctx.env));
  } catch {
    throw ApiError.unauthorized('Your session has expired. Please log in again.');
  }

  const row = await getDB(ctx.env).prepare('SELECT * FROM users WHERE id = ?').bind(claims.sub).first();
  if (!row) throw ApiError.unauthorized('This account no longer exists.');

  ctx.user = row;
  return row;
}
