// Small HTTP toolkit shared by every Worker route: errors, JSON envelopes,
// cookies, CSRF checks and best-effort rate limiting. Dependency-free so the
// whole API runs on the Cloudflare Workers runtime.

export class ApiError extends Error {
  constructor(status, message, details = undefined) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }

  static badRequest(message = 'Invalid request', details) {
    return new ApiError(400, message, details);
  }

  static unauthorized(message = 'Please log in to continue') {
    return new ApiError(401, message);
  }

  static forbidden(message = 'You are not allowed to do that') {
    return new ApiError(403, message);
  }

  static notFound(message = 'Not found') {
    return new ApiError(404, message);
  }

  static conflict(message = 'Resource already exists') {
    return new ApiError(409, message);
  }

  static tooLarge(message = 'Uploaded file is too large') {
    return new ApiError(413, message);
  }

  static validation(message = 'Validation failed', details) {
    return new ApiError(422, message, details);
  }

  static internal(message = 'Something went wrong on our side') {
    return new ApiError(500, message);
  }

  static unavailable(message = 'This service is not configured') {
    return new ApiError(503, message);
  }
}

const BASE_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

/** Builds a JSON response and attaches every cookie queued on the context. */
export function respond(ctx, body, status = 200, headers = {}) {
  const response = new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { ...BASE_HEADERS, ...headers },
  });
  for (const cookie of ctx.setCookies) response.headers.append('Set-Cookie', cookie);
  return response;
}

export function ok(ctx, data, extra = {}, status = 200) {
  return respond(ctx, { success: true, data, ...extra }, status);
}

export function message(ctx, text, extra = {}, status = 200) {
  return respond(ctx, { success: true, message: text, ...extra }, status);
}

/** Parses `name=value; name2=value2` cookie headers into a plain object. */
export function parseCookies(header) {
  const cookies = {};
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const name = part.slice(0, index).trim();
    if (!name) continue;
    const raw = part.slice(index + 1).trim();
    try {
      cookies[name] = decodeURIComponent(raw);
    } catch {
      cookies[name] = raw;
    }
  }
  return cookies;
}

export function serializeCookie(name, value, options = {}) {
  const { maxAge, httpOnly = true, sameSite = 'Strict', secure = false, path = '/', domain } = options;
  let cookie = `${name}=${encodeURIComponent(value)}; Path=${path}; SameSite=${sameSite}`;
  if (httpOnly) cookie += '; HttpOnly';
  if (secure) cookie += '; Secure';
  if (domain) cookie += `; Domain=${domain}`;
  if (maxAge !== undefined) cookie += `; Max-Age=${Math.max(0, Math.floor(maxAge))}`;
  return cookie;
}

const DURATION_UNITS = { s: 1, m: 60, h: 3600, d: 86400 };

/** Parses expiry strings such as `7d`, `12h` or `30m` into seconds. */
export function parseDuration(value, fallbackSeconds = 7 * 86400) {
  const match = /^\s*(\d+)\s*([smhd])?\s*$/i.exec(String(value || ''));
  if (!match) return fallbackSeconds;
  const amount = Number(match[1]);
  const unit = (match[2] || 's').toLowerCase();
  const seconds = amount * (DURATION_UNITS[unit] || 1);
  return seconds > 0 ? seconds : fallbackSeconds;
}

const bool = (value, fallback = false) =>
  value === undefined ? fallback : ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());

/** Reads runtime configuration from Worker vars/secrets with the same defaults as server/.env. */
export function getConfig(env) {
  return {
    jwtSecret: (env.JWT_SECRET || '').trim(),
    cookieName: (env.JWT_COOKIE_NAME || 'ols_token').trim(),
    csrfCookieName: (env.CSRF_COOKIE_NAME || 'ols_csrf').trim(),
    cookieDomain: (env.COOKIE_DOMAIN || '').trim() || undefined,
    jwtTtlSeconds: parseDuration(env.JWT_EXPIRES_IN, 7 * 86400),
    // PBKDF2-SHA256 iterations. Kept modest so hashing fits the Workers Free
    // plan's 10ms CPU budget; raise it via the PBKDF2_ITERATIONS variable on a
    // paid plan.
    pbkdf2Iterations: Math.max(1000, Number(env.PBKDF2_ITERATIONS || 15000)),
    admin: {
      name: (env.ADMIN_NAME || 'Me').trim(),
      email: (env.ADMIN_EMAIL || '').trim().toLowerCase(),
      password: env.ADMIN_PASSWORD || '',
      partnerName: (env.PARTNER_NAME || 'You').trim(),
      anniversary: (env.ANNIVERSARY_DATE || '2025-08-01').trim(),
    },
    uploads: {
      maxFileSizeMb: Number(env.MAX_FILE_SIZE_MB || 8),
      maxFiles: Number(env.MAX_FILES_PER_UPLOAD || 20),
      // Advertised to the browser so it batches big selections; Workers accept
      // much larger request bodies than Vercel did.
      maxRequestBytes: Number(env.MAX_UPLOAD_REQUEST_MB || 16) * 1024 * 1024,
      allowedFormats: ['jpg', 'jpeg', 'png', 'webp'],
      maxWidth: Number(env.IMAGE_MAX_WIDTH || 2000),
      thumbWidth: Number(env.IMAGE_THUMB_WIDTH || 900),
    },
    rateLimit: {
      windowMs: Number(env.RATE_LIMIT_WINDOW_MINUTES || 15) * 60 * 1000,
      max: Number(env.RATE_LIMIT_MAX || 600),
      loginMax: Number(env.RATE_LIMIT_LOGIN_MAX || 10),
    },
    clientUrls: (env.CLIENT_URL || '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean),
    trustProxy: bool(env.TRUST_PROXY, true),
  };
}

export function isSecureRequest(ctx) {
  const proto = ctx.request.headers.get('x-forwarded-proto');
  if (proto) return proto.split(',')[0].trim() === 'https';
  return ctx.url.protocol === 'https:';
}

/** Constant-time-ish comparison used for CSRF tokens and password hashes. */
export function timingSafeEqual(a, b) {
  const encoder = new TextEncoder();
  const left = encoder.encode(String(a));
  const right = encoder.encode(String(b));
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i += 1) diff |= left[i] ^ right[i];
  return diff === 0;
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Double-submit cookie CSRF protection: state-changing requests must echo the
 * readable `ols_csrf` cookie in the `x-csrf-token` header.
 */
export function enforceCsrf(ctx) {
  if (SAFE_METHODS.has(ctx.request.method)) return;
  const config = getConfig(ctx.env);
  const cookieToken = ctx.cookies[config.csrfCookieName];
  const headerToken = ctx.request.headers.get('x-csrf-token');
  if (!cookieToken || !headerToken || !timingSafeEqual(cookieToken, headerToken)) {
    throw ApiError.forbidden('Security token missing or invalid. Please refresh the page.');
  }
}

// Best-effort in-memory rate limiting per isolate (Cloudflare may run several
// isolates; this still stops runaway loops from a single client).
const buckets = new Map();

export function rateLimit(ctx, bucket, max, windowMs, messageText) {
  const ip = ctx.request.headers.get('CF-Connecting-IP') || 'local';
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  let entry = buckets.get(key);
  if (!entry || entry.reset <= now) {
    entry = { count: 0, reset: now + windowMs };
    buckets.set(key, entry);
  }
  entry.count += 1;

  if (buckets.size > 5000) {
    for (const [entryKey, value] of buckets) {
      if (value.reset <= now) buckets.delete(entryKey);
    }
  }

  if (entry.count > max) {
    throw new ApiError(429, messageText || 'Too many requests. Please slow down a little.');
  }
}

const MAX_JSON_BYTES = 1024 * 1024;

/** Reads a JSON request body with the same 1 MB cap the Express app used. */
export async function readJson(ctx) {
  const length = Number(ctx.request.headers.get('content-length') || 0);
  if (length > MAX_JSON_BYTES) throw ApiError.tooLarge('That request was too large.');
  const text = await ctx.request.text();
  if (!text) return {};
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    throw ApiError.badRequest('Malformed JSON in the request body.');
  }
}

/**
 * Reads a multipart, urlencoded or JSON body as a FormData-like object so the
 * same handlers work for file uploads and plain JSON edits.
 */
export async function readForm(ctx) {
  const type = (ctx.request.headers.get('content-type') || '').toLowerCase();
  if (type.includes('multipart/form-data')) {
    try {
      return await ctx.request.formData();
    } catch {
      throw ApiError.badRequest('Could not read the uploaded form data.');
    }
  }
  if (type.includes('application/x-www-form-urlencoded')) {
    const params = new URLSearchParams(await ctx.request.text());
    const form = new FormData();
    for (const [key, value] of params.entries()) form.append(key, value);
    return form;
  }
  if (type.includes('application/json')) {
    const body = await readJson(ctx);
    const form = new FormData();
    for (const [key, value] of Object.entries(body)) {
      if (value === undefined || value === null) continue;
      form.append(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
    }
    return form;
  }
  return new FormData();
}

/** Reads a text field from a FormData, ignoring file entries. */
export function field(form, name) {
  const value = form.get(name);
  return typeof value === 'string' ? value : undefined;
}

/** Returns every File stored under `name` in a FormData. */
export function files(form, name) {
  return form.getAll(name).filter((value) => typeof value !== 'string' && value && typeof value.arrayBuffer === 'function');
}

export function singleFile(form, name) {
  return files(form, name)[0] || null;
}

/** Builds a JSON 404 for unknown API routes. */
export function notFoundResponse(ctx) {
  return respond(ctx, { success: false, message: `Route ${ctx.request.method} ${ctx.url.pathname}${ctx.url.search} does not exist.` }, 404);
}
