import User from '../models/User.js';
import Settings from '../models/Settings.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import config from '../config/env.js';
import { clearAuthCookies, ensureCsrfCookie, setAuthCookies, signAccessToken, verifyAccessToken } from '../utils/cookies.js';

/** GET /api/auth/session — public; reports auth state and issues the CSRF cookie. */
export const session = asyncHandler(async (req, res) => {
  ensureCsrfCookie(req, res);

  // Guests still need the couple profile to render names, dates and the hero photo.
  const settings = await Settings.getSingleton();
  const token = req.cookies?.[config.jwt.cookieName];
  if (!token) {
    res.json({ success: true, data: { authenticated: false, settings } });
    return;
  }

  try {
    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub);
    if (!user) {
      clearAuthCookies(res);
      res.json({ success: true, data: { authenticated: false, settings } });
      return;
    }
    res.json({ success: true, data: { authenticated: true, user: user.toSafeJSON(), settings } });
  } catch {
    clearAuthCookies(res);
    res.json({ success: true, data: { authenticated: false, settings } });
  }
});

/** POST /api/auth/login */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) throw ApiError.unauthorized('Those credentials do not match our records.');

  const matches = await user.comparePassword(password);
  if (!matches) throw ApiError.unauthorized('Those credentials do not match our records.');

  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  setAuthCookies(res, signAccessToken(user));

  res.json({
    success: true,
    message: 'Welcome back, love birds.',
    data: { user: user.toSafeJSON() },
  });
});

/** POST /api/auth/logout */
export const logout = asyncHandler(async (_req, res) => {
  clearAuthCookies(res);
  res.json({ success: true, message: 'You have been signed out.' });
});

/** GET /api/auth/me */
export const me = asyncHandler(async (req, res) => {
  const settings = await Settings.getSingleton();
  res.json({
    success: true,
    data: { user: req.user.toSafeJSON(), settings },
  });
});

/** PATCH /api/auth/password */
export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+passwordHash');
  const matches = await user.comparePassword(currentPassword);
  if (!matches) throw ApiError.badRequest('Your current password is not correct.');

  user.passwordHash = await User.hashPassword(newPassword);
  await user.save({ validateBeforeSave: false });

  setAuthCookies(res, signAccessToken(user));
  res.json({ success: true, message: 'Your password has been updated.' });
});

/** PATCH /api/auth/account */
export const updateAccount = asyncHandler(async (req, res) => {
  const { name, email } = req.body;

  const existing = await User.findOne({ email, _id: { $ne: req.user._id } });
  if (existing) throw ApiError.conflict('That email is already used by another account.');

  req.user.name = name;
  req.user.email = email;
  await req.user.save();

  res.json({ success: true, message: 'Your account details were saved.', data: { user: req.user.toSafeJSON() } });
});
