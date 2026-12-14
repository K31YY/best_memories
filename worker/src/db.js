// Cloudflare D1 (SQLite) data layer: schema bootstrap, row mappers that keep
// the exact JSON shapes the React client expects, and the first-run admin seed.

import { ApiError } from './http.js';
import { hashPassword } from './security.js';

const DEFAULT_ANNIVERSARY = '2025-08-01T00:00:00.000Z';
const DEFAULT_TAGLINE = 'Every Moment With You Is My Favorite Memory.';

export const nowIso = () => new Date().toISOString();
export const newId = () => crypto.randomUUID();

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'admin',
    partner_name TEXT NOT NULL DEFAULT '',
    last_login_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    your_name TEXT NOT NULL DEFAULT 'Me',
    partner_name TEXT NOT NULL DEFAULT 'You',
    anniversary_date TEXT NOT NULL DEFAULT '2025-08-01T00:00:00.000Z',
    tagline TEXT NOT NULL DEFAULT 'Every Moment With You Is My Favorite Memory.',
    hero_image TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS photos (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'Daily Memories',
    taken_at TEXT NOT NULL,
    location TEXT NOT NULL DEFAULT '',
    images TEXT NOT NULL,
    favorite INTEGER NOT NULL DEFAULT 0,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_photos_taken_at ON photos (taken_at)`,
  `CREATE INDEX IF NOT EXISTS idx_photos_created_at ON photos (created_at)`,
  `CREATE TABLE IF NOT EXISTS timeline_events (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    date TEXT NOT NULL,
    location TEXT NOT NULL DEFAULT '',
    type TEXT NOT NULL DEFAULT 'Milestone',
    image TEXT,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_timeline_date ON timeline_events (date)`,
  `CREATE TABLE IF NOT EXISTS letters (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    from_name TEXT NOT NULL DEFAULT '',
    to_name TEXT NOT NULL DEFAULT '',
    written_at TEXT NOT NULL,
    is_sealed INTEGER NOT NULL DEFAULT 0,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_letters_written_at ON letters (written_at)`,
  `CREATE TABLE IF NOT EXISTS special_dates (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    date TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'custom',
    description TEXT NOT NULL DEFAULT '',
    emoji TEXT NOT NULL DEFAULT '💖',
    recurring INTEGER NOT NULL DEFAULT 1,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_special_dates_date ON special_dates (date)`,
];

export function getDB(env) {
  if (!env.DB) throw ApiError.unavailable('Database is not configured for this host (missing D1 binding "DB").');
  return env.DB;
}

let schemaPromise = null;

/** Creates tables/indexes once per isolate (idempotent). */
export function ensureSchema(env) {
  if (!schemaPromise) {
    const db = getDB(env);
    schemaPromise = db
      .batch(SCHEMA_STATEMENTS.map((sql) => db.prepare(sql)))
      .catch((error) => {
        schemaPromise = null;
        throw error;
      });
  }
  return schemaPromise;
}

function safeParse(json, fallback) {
  if (json === null || json === undefined || json === '') return fallback;
  if (typeof json === 'object') return json;
  try {
    return JSON.parse(json);
  } catch {
    return fallback;
  }
}

// ─── Row → API mappers (Mongoose-compatible shapes) ─────────────────────────

export const mapUser = (row) =>
  row
    ? {
        _id: row.id,
        name: row.name,
        email: row.email,
        role: row.role,
        partnerName: row.partner_name,
        ...(row.last_login_at ? { lastLoginAt: row.last_login_at } : {}),
        createdAt: row.created_at,
      }
    : null;

export const mapSettings = (row) => ({
  _id: row.key,
  yourName: row.your_name,
  partnerName: row.partner_name,
  anniversaryDate: row.anniversary_date,
  tagline: row.tagline,
  ...(row.hero_image ? { heroImage: safeParse(row.hero_image, null) } : {}),
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const mapPhoto = (row) => ({
  _id: row.id,
  title: row.title,
  description: row.description,
  category: row.category,
  takenAt: row.taken_at,
  location: row.location,
  images: safeParse(row.images, []),
  favorite: Boolean(row.favorite),
  createdBy: row.created_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const mapTimelineEvent = (row) => ({
  _id: row.id,
  title: row.title,
  description: row.description,
  date: row.date,
  location: row.location,
  type: row.type,
  ...(row.image ? { image: safeParse(row.image, null) } : {}),
  createdBy: row.created_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const mapLetter = (row) => ({
  _id: row.id,
  title: row.title,
  body: row.body,
  from: row.from_name,
  to: row.to_name,
  writtenAt: row.written_at,
  isSealed: Boolean(row.is_sealed),
  createdBy: row.created_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const mapSpecialDate = (row) => ({
  _id: row.id,
  title: row.title,
  date: row.date,
  type: row.type,
  description: row.description,
  emoji: row.emoji,
  recurring: Boolean(row.recurring),
  createdBy: row.created_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

// ─── Settings singleton ─────────────────────────────────────────────────────

export async function getSettingsRow(env, defaults = {}) {
  const db = getDB(env);
  const select = () => db.prepare('SELECT * FROM settings WHERE key = ?').bind('couple').first();
  const existing = await select();
  if (existing) return existing;

  const now = nowIso();
  await db
    .prepare(
      `INSERT OR IGNORE INTO settings (key, your_name, partner_name, anniversary_date, tagline, hero_image, created_at, updated_at)
       VALUES ('couple', ?, ?, ?, ?, NULL, ?, ?)`
    )
    .bind(
      defaults.yourName || 'Me',
      defaults.partnerName || 'You',
      defaults.anniversaryDate || DEFAULT_ANNIVERSARY,
      defaults.tagline || DEFAULT_TAGLINE,
      now,
      now
    )
    .run();
  return select();
}

// ─── First-run administrator ────────────────────────────────────────────────

function anniversaryIso(value) {
  const parsed = new Date(value || '2025-08-01');
  return Number.isNaN(parsed.getTime()) ? DEFAULT_ANNIVERSARY : parsed.toISOString();
}

/**
 * Seeds the first administrator from env vars when the database has no users
 * yet, and guarantees the settings singleton exists.
 */
export async function ensureAdmin(env, config) {
  const db = getDB(env);
  const countRow = await db.prepare('SELECT COUNT(*) AS count FROM users').first();
  const existingUsers = Number(countRow?.count || 0);

  if (existingUsers > 0) {
    await getSettingsRow(env);
    return;
  }

  const { email, password, name, partnerName, anniversary } = config.admin;
  if (!email || !password) {
    throw new Error('No administrator exists yet. Set ADMIN_EMAIL and ADMIN_PASSWORD in the Worker variables/secrets.');
  }
  if (password.length < 8) {
    throw new Error('ADMIN_PASSWORD must be at least 8 characters long.');
  }

  const passwordHash = await hashPassword(password, config.pbkdf2Iterations);
  const now = nowIso();
  await db.batch([
    db
      .prepare(
        `INSERT INTO users (id, name, email, password_hash, role, partner_name, last_login_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'admin', ?, NULL, ?, ?)`
      )
      .bind(newId(), name, email, passwordHash, partnerName, now, now),
    db
      .prepare(
        `INSERT OR IGNORE INTO settings (key, your_name, partner_name, anniversary_date, tagline, hero_image, created_at, updated_at)
         VALUES ('couple', ?, ?, ?, ?, NULL, ?, ?)`
      )
      .bind(name, partnerName, anniversaryIso(anniversary), DEFAULT_TAGLINE, now, now),
  ]);
  console.log(`[auth] administrator created for ${email}`);
}
