import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import morgan from 'morgan';
import mongoSanitize from 'express-mongo-sanitize';
import rateLimit from 'express-rate-limit';
import config, { SERVER_ROOT } from './config/env.js';
import csrfProtection from './middleware/csrfMiddleware.js';
import { errorHandler, notFound } from './middleware/errorMiddleware.js';
import authRoutes from './routes/authRoutes.js';
import photoRoutes from './routes/photoRoutes.js';
import timelineRoutes from './routes/timelineRoutes.js';
import letterRoutes from './routes/letterRoutes.js';
import specialDateRoutes from './routes/specialDateRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import { storageInfo } from './services/storageService.js';

const app = express();

if (config.trustProxy) app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'same-site' },
    contentSecurityPolicy: config.isProd
      ? {
          directives: {
            defaultSrc: ["'self'"],
            imgSrc: ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com'],
            styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
            fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
            scriptSrc: ["'self'"],
            connectSrc: ["'self'", ...(config.cloudinary.enabled ? ['https://api.cloudinary.com'] : [])],
          },
        }
      : false,
  })
);

app.use(
  cors({
    // Same-origin hosting (Vercel serves the SPA and this API together) sends no
    // Origin header at all; a split deployment must list its origins in
    // CLIENT_URL (comma separated).
    origin: (origin, callback) => callback(null, !origin || config.clientUrls.includes(origin)),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());
app.use(mongoSanitize());
app.use(compression());
if (!config.isProd) app.use(morgan('dev'));

app.use(
  '/api',
  rateLimit({
    windowMs: config.rateLimit.windowMs,
    max: config.rateLimit.max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many requests. Please slow down a little.' },
  })
);

// CSRF protection for every state-changing API call.
app.use('/api', csrfProtection);

app.get('/api/health', (_req, res) => {
  res.json({
    success: true,
    data: {
      status: 'ok',
      environment: config.nodeEnv,
      storage: storageInfo(),
      time: new Date().toISOString(),
    },
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/photos', photoRoutes);
app.use('/api/timeline', timelineRoutes);
app.use('/api/letters', letterRoutes);
app.use('/api/special-dates', specialDateRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/dashboard', dashboardRoutes);

// Serve the built client in production. Serverless hosts (Vercel) serve the
// static build themselves, so only a Node host needs this fallback.
if (config.isProd && !config.isServerless) {
  const clientDist = path.resolve(SERVER_ROOT, '..', 'client', 'dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist, { maxAge: '7d', index: false }));
    app.get(/^\/(?!api).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  }
}

app.use(notFound);
app.use(errorHandler);

export default app;
