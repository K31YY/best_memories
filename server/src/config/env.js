import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Absolute path to the `server/` folder. */
export const SERVER_ROOT = path.resolve(__dirname, '..', '..');

const raw = process.env;
const bool = (value, fallback = false) =>
  value === undefined ? fallback : ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());

const NODE_ENV = raw.NODE_ENV || 'development';
const isProd = NODE_ENV === 'production';
// Vercel/AWS Lambda run the API as a function: the filesystem is read-only and
// nothing but the database survives between invocations.
const isServerless = Boolean(raw.VERCEL || raw.AWS_LAMBDA_FUNCTION_NAME);

const clientUrls = (raw.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);


const cloudinaryCloudName = raw.CLOUDINARY_CLOUD_NAME?.trim();
const cloudinaryApiKey = raw.CLOUDINARY_API_KEY?.trim();
const cloudinaryApiSecret = raw.CLOUDINARY_API_SECRET?.trim();

const config = {
  nodeEnv: NODE_ENV,
  isProd,
  isServerless,
  port: Number(raw.PORT || 5000),
  mongodbUri: raw.MONGODB_URI?.trim() || '',
  clientUrl: clientUrls[0] || 'http://localhost:5173',
  clientUrls,
  jwt: {
    secret: raw.JWT_SECRET?.trim() || 'dev-only-insecure-secret-change-me',
    expiresIn: raw.JWT_EXPIRES_IN?.trim() || '7d',
    cookieName: raw.JWT_COOKIE_NAME?.trim() || 'ols_token',
    csrfCookieName: raw.CSRF_COOKIE_NAME?.trim() || 'ols_csrf',
    cookieDomain: raw.COOKIE_DOMAIN?.trim() || undefined,
  },
  cloudinary: {
    cloudName: cloudinaryCloudName || '',
    apiKey: cloudinaryApiKey || '',
    apiSecret: cloudinaryApiSecret || '',
    folder: raw.CLOUDINARY_FOLDER?.trim() || 'our-love-story',
    get enabled() {
      return Boolean(cloudinaryCloudName && cloudinaryApiKey && cloudinaryApiSecret);
    },
  },
  uploads: {
    dir: path.resolve(SERVER_ROOT, raw.UPLOAD_DIR?.trim() || 'uploads'),
    maxFileSizeMb: Number(raw.MAX_FILE_SIZE_MB || 8),
    // Upper bound for one multipart request. The client reads this value from
    // /api/health and splits larger selections into batches of this size.
    maxFiles: Number(raw.MAX_FILES_PER_UPLOAD || 20),
    // Advertised to the client so it never builds a request bigger than the
    // hosting platform accepts (Vercel caps bodies at ~4.5MB).
    maxRequestBytes: Number(raw.MAX_UPLOAD_REQUEST_MB || 4) * 1024 * 1024,
    // Local disk storage needs a filesystem that outlives the process.
    localWritesEnabled: !isServerless,
    allowedFormats: ['jpg', 'jpeg', 'png', 'webp'],
    maxWidth: Number(raw.IMAGE_MAX_WIDTH || 2000),
    thumbWidth: Number(raw.IMAGE_THUMB_WIDTH || 900),
  },
  admin: {
    name: raw.ADMIN_NAME?.trim() || 'Me',
    email: raw.ADMIN_EMAIL?.trim() || '',
    password: raw.ADMIN_PASSWORD || '',
    partnerName: raw.PARTNER_NAME?.trim() || 'You',
    anniversary: raw.ANNIVERSARY_DATE?.trim() || '2024-08-01',
  },
  rateLimit: {
    windowMs: Number(raw.RATE_LIMIT_WINDOW_MINUTES || 15) * 60 * 1000,
    max: Number(raw.RATE_LIMIT_MAX || 600),
    loginMax: Number(raw.RATE_LIMIT_LOGIN_MAX || 10),
  },
  // Serverless platforms (Vercel) sit behind a proxy; trust one hop so rate
  // limiting sees the real client IP.
  trustProxy: bool(raw.TRUST_PROXY, isServerless),
  useMemoryDb: bool(raw.USE_MEMORY_DB, false),
};

if (config.isProd && config.jwt.secret.startsWith('dev-only')) {
  throw new Error('JWT_SECRET must be configured in production.');
}
if (config.isProd && !config.cloudinary.enabled) {
  // Not fatal outside serverless: local storage stays behind auth, but warn loudly.
  console.warn(
    config.isServerless
      ? '[config] Cloudinary is not configured — image uploads will be rejected on this host.'
      : '[config] Cloudinary is not configured — uploads will be stored on local disk.'
  );
}

export default config;
