// /api/special-dates/* handlers.

import { ApiError, readJson, respond } from '../http.js';
import { getDB, mapSpecialDate, newId, nowIso } from '../db.js';
import { requireAuth } from '../session.js';
import { SPECIAL_DATE_TYPES, validateSpecialDateCreate, validateSpecialDateUpdate } from '../validate.js';

const UPDATE_FIELDS = ['title', 'date', 'type', 'description', 'emoji', 'recurring'];

/** Returns the next calendar occurrence of a (possibly recurring) date. */
function nextOccurrence(dateValue, recurring) {
  const now = new Date();
  const base = new Date(dateValue);
  if (!recurring) return base;

  const next = new Date(base);
  next.setFullYear(now.getFullYear());
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);
  if (next < endOfToday) next.setFullYear(now.getFullYear() + 1);
  return next;
}

export function decorate(item) {
  const next = nextOccurrence(item.date, item.recurring);
  const daysRemaining = Math.ceil((next.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  return { ...item, nextOccurrence: next.toISOString(), daysRemaining };
}

/** GET /api/special-dates */
export async function listSpecialDates(ctx) {
  const { results } = await getDB(ctx.env).prepare('SELECT * FROM special_dates ORDER BY date ASC').all();
  const decorated = (results || []).map((row) => decorate(mapSpecialDate(row))).sort((a, b) => a.daysRemaining - b.daysRemaining);
  return respond(ctx, { success: true, data: decorated, meta: { types: SPECIAL_DATE_TYPES } });
}

/** POST /api/special-dates */
export async function createSpecialDate(ctx) {
  const user = await requireAuth(ctx);
  const values = validateSpecialDateCreate(await readJson(ctx));

  const db = getDB(ctx.env);
  const id = newId();
  const now = nowIso();
  await db
    .prepare(
      `INSERT INTO special_dates (id, title, date, type, description, emoji, recurring, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      id,
      values.title,
      values.date,
      values.type,
      values.description,
      values.emoji,
      values.recurring ? 1 : 0,
      user.id,
      now,
      now
    )
    .run();

  const row = await db.prepare('SELECT * FROM special_dates WHERE id = ?').bind(id).first();
  return respond(ctx, { success: true, message: 'That special day is now on our calendar.', data: decorate(mapSpecialDate(row)) }, 201);
}

/** PUT /api/special-dates/:id */
export async function updateSpecialDate(ctx) {
  await requireAuth(ctx);
  const db = getDB(ctx.env);
  const row = await db.prepare('SELECT * FROM special_dates WHERE id = ?').bind(ctx.params.id).first();
  if (!row) throw ApiError.notFound('That special day could not be found.');

  const body = await readJson(ctx);
  const raw = {};
  for (const key of UPDATE_FIELDS) {
    if (body[key] !== undefined) raw[key] = body[key];
  }
  const values = validateSpecialDateUpdate(raw);

  const next = {
    title: values.title !== undefined ? values.title : row.title,
    date: values.date !== undefined ? values.date : row.date,
    type: values.type !== undefined ? values.type : row.type,
    description: values.description !== undefined ? values.description : row.description,
    emoji: values.emoji !== undefined ? values.emoji : row.emoji,
    recurring: values.recurring !== undefined ? (values.recurring ? 1 : 0) : row.recurring,
  };

  await db
    .prepare(
      `UPDATE special_dates SET title = ?, date = ?, type = ?, description = ?, emoji = ?, recurring = ?, updated_at = ?
       WHERE id = ?`
    )
    .bind(next.title, next.date, next.type, next.description, next.emoji, next.recurring, nowIso(), row.id)
    .run();

  const updated = await db.prepare('SELECT * FROM special_dates WHERE id = ?').bind(row.id).first();
  return respond(ctx, { success: true, message: 'That special day has been updated.', data: decorate(mapSpecialDate(updated)) });
}

/** DELETE /api/special-dates/:id */
export async function deleteSpecialDate(ctx) {
  await requireAuth(ctx);
  const db = getDB(ctx.env);
  const row = await db.prepare('SELECT * FROM special_dates WHERE id = ?').bind(ctx.params.id).first();
  if (!row) throw ApiError.notFound('That special day could not be found.');

  await db.prepare('DELETE FROM special_dates WHERE id = ?').bind(row.id).run();
  return respond(ctx, { success: true, message: 'That special day has been removed.', data: { _id: row.id } });
}
