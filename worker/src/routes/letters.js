// /api/letters/* handlers.

import { ApiError, readJson, respond } from '../http.js';
import { getDB, mapLetter, newId, nowIso } from '../db.js';
import { requireAuth } from '../session.js';
import { validateLetterCreate, validateLetterUpdate } from '../validate.js';

const UPDATE_FIELDS = ['title', 'body', 'from', 'to', 'writtenAt', 'isSealed'];

/** GET /api/letters */
export async function listLetters(ctx) {
  const q = ctx.url.searchParams.get('q');
  const db = getDB(ctx.env);

  if (q) {
    const like = `%${String(q).slice(0, 120).replace(/[\\%_]/g, '\\$&')}%`;
    const { results } = await db
      .prepare(
        `SELECT * FROM letters
         WHERE title LIKE ? ESCAPE '\\' OR body LIKE ? ESCAPE '\\' OR from_name LIKE ? ESCAPE '\\' OR to_name LIKE ? ESCAPE '\\'
         ORDER BY written_at DESC, created_at DESC`
      )
      .bind(like, like, like, like)
      .all();
    return respond(ctx, { success: true, data: (results || []).map(mapLetter) });
  }

  const { results } = await db.prepare('SELECT * FROM letters ORDER BY written_at DESC, created_at DESC').all();
  return respond(ctx, { success: true, data: (results || []).map(mapLetter) });
}

/** GET /api/letters/:id */
export async function getLetter(ctx) {
  const row = await getDB(ctx.env).prepare('SELECT * FROM letters WHERE id = ?').bind(ctx.params.id).first();
  if (!row) throw ApiError.notFound('That letter could not be found.');
  return respond(ctx, { success: true, data: mapLetter(row) });
}

/** POST /api/letters */
export async function createLetter(ctx) {
  const user = await requireAuth(ctx);
  const values = validateLetterCreate(await readJson(ctx));

  const db = getDB(ctx.env);
  const id = newId();
  const now = nowIso();
  await db
    .prepare(
      `INSERT INTO letters (id, title, body, from_name, to_name, written_at, is_sealed, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      id,
      values.title,
      values.body,
      values.from ?? '',
      values.to ?? '',
      values.writtenAt ?? now,
      values.isSealed ? 1 : 0,
      user.id,
      now,
      now
    )
    .run();

  const row = await db.prepare('SELECT * FROM letters WHERE id = ?').bind(id).first();
  return respond(ctx, { success: true, message: 'Your letter is sealed with love.', data: mapLetter(row) }, 201);
}

/** PUT /api/letters/:id */
export async function updateLetter(ctx) {
  await requireAuth(ctx);
  const db = getDB(ctx.env);
  const row = await db.prepare('SELECT * FROM letters WHERE id = ?').bind(ctx.params.id).first();
  if (!row) throw ApiError.notFound('That letter could not be found.');

  const body = await readJson(ctx);
  const raw = {};
  for (const key of UPDATE_FIELDS) {
    if (body[key] !== undefined) raw[key] = body[key];
  }
  const values = validateLetterUpdate(raw);

  const next = {
    title: values.title !== undefined ? values.title : row.title,
    body: values.body !== undefined ? values.body : row.body,
    from_name: values.from !== undefined ? values.from : row.from_name,
    to_name: values.to !== undefined ? values.to : row.to_name,
    written_at: values.writtenAt !== undefined ? values.writtenAt : row.written_at,
    is_sealed: values.isSealed !== undefined ? (values.isSealed ? 1 : 0) : row.is_sealed,
  };

  await db
    .prepare(
      `UPDATE letters SET title = ?, body = ?, from_name = ?, to_name = ?, written_at = ?, is_sealed = ?, updated_at = ?
       WHERE id = ?`
    )
    .bind(next.title, next.body, next.from_name, next.to_name, next.written_at, next.is_sealed, nowIso(), row.id)
    .run();

  const updated = await db.prepare('SELECT * FROM letters WHERE id = ?').bind(row.id).first();
  return respond(ctx, { success: true, message: 'Your letter has been updated.', data: mapLetter(updated) });
}

/** DELETE /api/letters/:id */
export async function deleteLetter(ctx) {
  await requireAuth(ctx);
  const db = getDB(ctx.env);
  const row = await db.prepare('SELECT * FROM letters WHERE id = ?').bind(ctx.params.id).first();
  if (!row) throw ApiError.notFound('That letter could not be found.');

  await db.prepare('DELETE FROM letters WHERE id = ?').bind(row.id).run();
  return respond(ctx, { success: true, message: 'That letter has been removed.', data: { _id: row.id } });
}
