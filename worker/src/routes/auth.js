// /api/auth/* handlers.

import { ApiError, getConfig, message, ok, rateLimit, readJson, respond } from '../http.js';
import { getDB, getSettingsRow, mapSettings, mapUser, nowIso } from '../db.js';
import { hashPassword, signAccessToken, verifyPassword } from '../security.js';
import { clearAuthCookies, ensureCsrfCookie, optionalUserRow, requireAuth, setAuthCookies } from '../session.js';
import { validateChangePassword, validateLogin, validateUpdateAccount } from '../validate.js';

/** GET /api/auth/session — public bootstrap + CSRF cookie issuer. */
export async function session(ctx) {
  ensureCsrfCookie(ctx);
  const [settingsRow, userRow] = await Promise.all([getSettingsRow(ctx.env), optionalUserRow(ctx)]);
  const settings = mapSettings(settingsRow);

  if (!userRow) {
    const config = getConfig(ctx.env);
    if (ctx.cookies[config.cookieName]) clearAuthCookies(ctx);
    return ok(ctx, { authenticated: false, settings });
  }
  return ok(ctx, { authenticated: true, user: mapUser(userRow), settings });
}

/** POST /api/auth/login */
export async function login(ctx) {
  const config = getConfig(ctx.env);
  rateLimit(ctx, 'login', config.rateLimit.loginMax, config.rateLimit.windowMs, 'Too many login attempts. Please try again in a little while.');

  const body = await readJson(ctx);
  const { email, password } = validateLogin(body);
  const db = getDB(ctx.env);

  const row = await db.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
  if (!row) throw ApiError.unauthorized('Those credentials do not match our records.');

  const matches = await verifyPassword(password, row.password_hash);
  if (!matches) throw ApiError.unauthorized('Those credentials do not match our records.');

  const now = nowIso();
  row.last_login_at = now;
  row.updated_at = now;

  const token = await signAccessToken(row, config);
  setAuthCookies(ctx, token);

  const [settingsRow] = await Promise.all([
    getSettingsRow(ctx.env),
    db.prepare('UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?').bind(now, now, row.id).run(),
  ]);

  return message(ctx, 'Welcome back, love birds.', {
    data: { user: mapUser(row), settings: mapSettings(settingsRow) },
  });
}

/** POST /api/auth/logout */
export async function logout(ctx) {
  clearAuthCookies(ctx);
  return message(ctx, 'You have been signed out.');
}

/** GET /api/auth/me */
export async function me(ctx) {
  const [row, settingsRow] = await Promise.all([requireAuth(ctx), getSettingsRow(ctx.env)]);
  return ok(ctx, { user: mapUser(row), settings: mapSettings(settingsRow) });
}

/** PATCH /api/auth/password */
export async function changePassword(ctx) {
  const row = await requireAuth(ctx);
  const body = await readJson(ctx);
  const { currentPassword, newPassword } = validateChangePassword(body);

  const matches = await verifyPassword(currentPassword, row.password_hash);
  if (!matches) throw ApiError.badRequest('Your current password is not correct.');

  const config = getConfig(ctx.env);
  const hash = await hashPassword(newPassword, config.pbkdf2Iterations);
  const now = nowIso();
  await getDB(ctx.env).prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').bind(hash, now, row.id).run();

  const token = await signAccessToken(row, config);
  setAuthCookies(ctx, token);
  return message(ctx, 'Your password has been updated.');
}

/** PATCH /api/auth/account */
export async function updateAccount(ctx) {
  const row = await requireAuth(ctx);
  const body = await readJson(ctx);
  const { name, email } = validateUpdateAccount(body);

  const db = getDB(ctx.env);
  const existing = await db.prepare('SELECT id FROM users WHERE email = ? AND id != ?').bind(email, row.id).first();
  if (existing) throw ApiError.conflict('That email is already used by another account.');

  const now = nowIso();
  await db.prepare('UPDATE users SET name = ?, email = ?, updated_at = ? WHERE id = ?').bind(name, email, now, row.id).run();
  row.name = name;
  row.email = email;
  row.updated_at = now;

  return respond(ctx, { success: true, message: 'Your account details were saved.', data: { user: mapUser(row) } });
}
