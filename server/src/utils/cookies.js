import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import config from '../config/env.js';

export const signAccessToken = (user) =>
  jwt.sign({ sub: String(user._id), role: user.role }, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  });

export const verifyAccessToken = (token) => jwt.verify(token, config.jwt.secret);

export const createCsrfToken = () => crypto.randomBytes(32).toString('hex');

const baseCookieOptions = (isProd) => ({
  httpOnly: true,
  sameSite: 'strict',
  secure: isProd,
  path: '/',
  ...(config.jwt.cookieDomain ? { domain: config.jwt.cookieDomain } : {}),
});

/**
 * Issues the auth + CSRF cookie pair.
 * - `ols_token`: httpOnly JWT, never readable by JS.
 * - `ols_csrf`: readable random token used for the double-submit CSRF check.
 */
export function setAuthCookies(res, token) {
  const maxAge = 7 * 24 * 60 * 60 * 1000;
  res.cookie(config.jwt.cookieName, token, { ...baseCookieOptions(config.isProd), maxAge });
  res.cookie(config.jwt.csrfCookieName, createCsrfToken(), {
    ...baseCookieOptions(config.isProd),
    httpOnly: false,
    maxAge,
  });
}

/** Makes sure a readable CSRF cookie exists before any state-changing request. */
export function ensureCsrfCookie(req, res) {
  const existing = req.cookies?.[config.jwt.csrfCookieName];
  if (existing) return existing;
  const token = createCsrfToken();
  res.cookie(config.jwt.csrfCookieName, token, {
    ...baseCookieOptions(config.isProd),
    httpOnly: false,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  return token;
}

export function clearAuthCookies(res) {
  const opts = baseCookieOptions(config.isProd);
  res.clearCookie(config.jwt.cookieName, opts);
  res.clearCookie(config.jwt.csrfCookieName, { ...opts, httpOnly: false });
}

export default {
  signAccessToken,
  verifyAccessToken,
  setAuthCookies,
  clearAuthCookies,
  ensureCsrfCookie,
  createCsrfToken,
};
