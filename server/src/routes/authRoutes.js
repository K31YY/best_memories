import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import config from '../config/env.js';
import { changePassword, login, logout, me, session, updateAccount } from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { changePasswordSchema, loginSchema, updateAccountSchema } from '../validators/authValidators.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.loginMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts. Please try again in a little while.' },
});

/**
 * Public bootstrap endpoint: reports whether the visitor is signed in and always
 * makes sure the CSRF cookie exists so the login form can be submitted safely.
 */
router.get('/session', session);

router.post('/login', loginLimiter, validate(loginSchema), login);
router.post('/logout', logout);
router.get('/me', protect, me);
router.patch('/password', protect, validate(changePasswordSchema), changePassword);
router.patch('/account', protect, validate(updateAccountSchema), updateAccount);

export default router;
