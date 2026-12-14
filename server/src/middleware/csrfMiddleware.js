import crypto from 'node:crypto';
import config from '../config/env.js';
import ApiError from '../utils/ApiError.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const safeEqual = (a, b) => {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

/**
 * Double-submit cookie CSRF protection.
 * State-changing requests must echo the readable `ols_csrf` cookie value in the
 * `x-csrf-token` header. The httpOnly auth cookie alone can never authorize a
 * cross-site request because browsers will not attach custom headers cross-origin.
 */
export function csrfProtection(req, _res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  const cookieToken = req.cookies?.[config.jwt.csrfCookieName];
  const headerToken = req.get('x-csrf-token');

  if (!cookieToken || !headerToken || !safeEqual(cookieToken, headerToken)) {
    return next(ApiError.forbidden('Security token missing or invalid. Please refresh the page.'));
  }
  next();
}

export default csrfProtection;
