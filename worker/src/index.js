// Cloudflare Worker entry: serves the REST API under /api/* and lets the
// Assets binding serve the built React SPA for everything else.
// (wrangler.jsonc routes /api and /api/* to this Worker first.)

import {
  ApiError,
  enforceCsrf,
  getConfig,
  notFoundResponse,
  parseCookies,
  rateLimit,
  respond,
} from './http.js';
import { ensureAdmin, ensureSchema } from './db.js';
import { storageInfo } from './storage.js';
import * as auth from './routes/auth.js';
import * as photos from './routes/photos.js';
import * as timeline from './routes/timeline.js';
import * as letters from './routes/letters.js';
import * as specialDates from './routes/specialDates.js';
import * as settings from './routes/settings.js';
import * as dashboard from './routes/dashboard.js';

let readyPromise = null;

/** One-time boot work per isolate: schema bootstrap + first-run admin seed. */
export function ensureReady(env) {
  if (!readyPromise) {
    readyPromise = (async () => {
      const config = getConfig(env);
      if (!config.jwtSecret) {
        throw new Error('JWT_SECRET is not configured. Add it as a Worker secret (or var).');
      }
      await ensureSchema(env);
      await ensureAdmin(env, config);
    })().catch((error) => {
      readyPromise = null;
      throw error;
    });
  }
  return readyPromise;
}

function corsHeaders(ctx, origin) {
  if (!origin) return {};
  const config = getConfig(ctx.env);
  const allowed = config.clientUrls.length === 0 || config.clientUrls.includes(origin) || origin === ctx.url.origin;
  if (!allowed) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, x-csrf-token, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function withCors(ctx, response) {
  const origin = ctx.request.headers.get('origin');
  const headers = corsHeaders(ctx, origin);
  for (const [key, value] of Object.entries(headers)) {
    if (key !== 'Vary' || !response.headers.has('Vary')) response.headers.set(key, value);
  }
  return response;
}

function handleError(ctx, error) {
  if (error instanceof ApiError) {
    if (error.status >= 500) console.error(`[error] ${ctx.request.method} ${ctx.url.pathname}`, error.message);
    const body = { success: false, message: error.message, ...(error.details ? { errors: error.details } : {}) };
    return respond(ctx, body, error.status);
  }
  console.error(`[error] ${ctx.request.method} ${ctx.url.pathname}`, error);
  return respond(ctx, { success: false, message: 'Something went wrong on our side.' }, 500);
}

async function health(ctx) {
  return respond(ctx, {
    success: true,
    data: {
      status: 'ok',
      environment: ctx.env.NODE_ENV || 'production',
      storage: storageInfo(ctx.env),
      time: new Date().toISOString(),
    },
  });
}

/** Matches /api paths against the route table. */
async function route(ctx) {
  const method = ctx.request.method.toUpperCase();
  const relative = ctx.url.pathname.replace(/^\/api\/?/, '');
  const segments = relative.split('/').filter(Boolean).map(decodeSegment);
  const [resource, first, second] = segments;
  const rest = segments.slice(1);

  if (resource === 'health' && rest.length === 0 && method === 'GET') return health(ctx);

  if (resource === 'auth') {
    const sub = first;
    if (!sub) return notFoundResponse(ctx);
    if (rest.length === 1) {
      if (sub === 'session' && method === 'GET') return auth.session(ctx);
      if (sub === 'login' && method === 'POST') return auth.login(ctx);
      if (sub === 'logout' && method === 'POST') return auth.logout(ctx);
      if (sub === 'me' && method === 'GET') return auth.me(ctx);
      if (sub === 'password' && method === 'PATCH') return auth.changePassword(ctx);
      if (sub === 'account' && method === 'PATCH') return auth.updateAccount(ctx);
    }
    return notFoundResponse(ctx);
  }

  if (resource === 'photos') {
    if (rest.length === 0) {
      if (method === 'GET') return photos.listPhotos(ctx);
      if (method === 'POST') return photos.createPhoto(ctx);
      return notFoundResponse(ctx);
    }
    if (first === 'image' && second) {
      if (method !== 'GET' || rest.length !== 2) return notFoundResponse(ctx);
      ctx.params.filename = second;
      return photos.servePhotoImage(ctx);
    }
    if (rest.length === 1) {
      ctx.params.id = first;
      if (method === 'GET') return photos.getPhoto(ctx);
      if (method === 'PUT') return photos.updatePhoto(ctx);
      if (method === 'DELETE') return photos.deletePhoto(ctx);
    }
    return notFoundResponse(ctx);
  }

  if (resource === 'timeline') {
    if (rest.length === 0) {
      if (method === 'GET') return timeline.listEvents(ctx);
      if (method === 'POST') return timeline.createEvent(ctx);
      return notFoundResponse(ctx);
    }
    if (rest.length === 1) {
      ctx.params.id = first;
      if (method === 'PUT') return timeline.updateEvent(ctx);
      if (method === 'DELETE') return timeline.deleteEvent(ctx);
    }
    return notFoundResponse(ctx);
  }

  if (resource === 'letters') {
    if (rest.length === 0) {
      if (method === 'GET') return letters.listLetters(ctx);
      if (method === 'POST') return letters.createLetter(ctx);
      return notFoundResponse(ctx);
    }
    if (rest.length === 1) {
      ctx.params.id = first;
      if (method === 'GET') return letters.getLetter(ctx);
      if (method === 'PUT') return letters.updateLetter(ctx);
      if (method === 'DELETE') return letters.deleteLetter(ctx);
    }
    return notFoundResponse(ctx);
  }

  if (resource === 'special-dates') {
    if (rest.length === 0) {
      if (method === 'GET') return specialDates.listSpecialDates(ctx);
      if (method === 'POST') return specialDates.createSpecialDate(ctx);
      return notFoundResponse(ctx);
    }
    if (rest.length === 1) {
      ctx.params.id = first;
      if (method === 'PUT') return specialDates.updateSpecialDate(ctx);
      if (method === 'DELETE') return specialDates.deleteSpecialDate(ctx);
    }
    return notFoundResponse(ctx);
  }

  if (resource === 'settings' && rest.length === 0) {
    if (method === 'GET') return settings.getSettings(ctx);
    if (method === 'PUT') return settings.updateSettings(ctx);
    return notFoundResponse(ctx);
  }

  if (resource === 'dashboard' && rest.length === 0 && method === 'GET') return dashboard.getDashboard(ctx);

  return notFoundResponse(ctx);
}

function decodeSegment(segment) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

async function handleApi(request, env, executionCtx) {
  const url = new URL(request.url);
  const ctx = {
    request,
    env,
    executionCtx,
    url,
    cookies: parseCookies(request.headers.get('cookie')),
    setCookies: [],
    user: null,
    params: {},
  };

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { ...corsHeaders(ctx, request.headers.get('origin')), 'Access-Control-Allow-Headers': 'Content-Type, x-csrf-token, Authorization' } });
  }

  try {
    try {
      await ensureReady(env);
    } catch (error) {
      console.error('[api] boot failed:', error?.message || error);
      return respond(ctx, { success: false, message: `The API could not start: ${error?.message || 'unknown error'}` }, 503);
    }

    const config = getConfig(env);
    rateLimit(ctx, 'api', config.rateLimit.max, config.rateLimit.windowMs, 'Too many requests. Please slow down a little.');
    enforceCsrf(ctx);

    const response = await route(ctx);
    return withCors(ctx, response);
  } catch (error) {
    return withCors(ctx, handleError(ctx, error));
  }
}

export default {
  async fetch(request, env, executionCtx) {
    const url = new URL(request.url);
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      return handleApi(request, env, executionCtx);
    }
    if (env.ASSETS?.fetch) return env.ASSETS.fetch(request);
    return new Response('Not found', { status: 404 });
  },
};
