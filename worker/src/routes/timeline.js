// /api/timeline/* handlers.

import { ApiError, field, files as formFiles, readForm, respond } from '../http.js';
import { getDB, mapTimelineEvent, newId, nowIso } from '../db.js';
import { requireAuth } from '../session.js';
import { deleteImage, storeImage } from '../storage.js';
import { validateTimelineCreate, validateTimelineUpdate } from '../validate.js';

function parseJson(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function singleImageFile(ctx, form) {
  const images = formFiles(form, 'image');
  if (images.length > 1) throw ApiError.tooLarge('Unexpected file field in the upload.');
  return images[0] || null;
}

/** GET /api/timeline */
export async function listEvents(ctx) {
  const order = ctx.url.searchParams.get('sort') === 'latest' ? 'DESC' : 'ASC';
  const { results } = await getDB(ctx.env).prepare(`SELECT * FROM timeline_events ORDER BY date ${order}`).all();
  return respond(ctx, { success: true, data: (results || []).map(mapTimelineEvent) });
}

/** POST /api/timeline (multipart, optional `image`) */
export async function createEvent(ctx) {
  const user = await requireAuth(ctx);
  const form = await readForm(ctx);
  const imageFile = singleImageFile(ctx, form);

  const values = validateTimelineCreate({
    title: field(form, 'title'),
    description: field(form, 'description'),
    date: field(form, 'date'),
    location: field(form, 'location'),
    type: field(form, 'type'),
  });

  const image = imageFile ? await storeImage(ctx, imageFile, formFiles(form, 'imageThumb')[0] || null) : null;
  const db = getDB(ctx.env);
  const id = newId();
  const now = nowIso();
  try {
    await db
      .prepare(
        `INSERT INTO timeline_events (id, title, description, date, location, type, image, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        id,
        values.title,
        values.description,
        values.date,
        values.location,
        values.type,
        image ? JSON.stringify(image) : null,
        user.id,
        now,
        now
      )
      .run();
  } catch (error) {
    if (image) await deleteImage(ctx, image);
    throw error;
  }

  const row = await db.prepare('SELECT * FROM timeline_events WHERE id = ?').bind(id).first();
  return respond(ctx, { success: true, message: 'Your story just got a new chapter.', data: mapTimelineEvent(row) }, 201);
}

/** PUT /api/timeline/:id */
export async function updateEvent(ctx) {
  await requireAuth(ctx);
  const db = getDB(ctx.env);
  const row = await db.prepare('SELECT * FROM timeline_events WHERE id = ?').bind(ctx.params.id).first();
  if (!row) throw ApiError.notFound('That timeline moment could not be found.');

  const form = await readForm(ctx);
  const imageFile = singleImageFile(ctx, form);
  const raw = {};
  for (const key of ['title', 'description', 'date', 'location', 'type', 'removeImage']) {
    const value = field(form, key);
    if (value !== undefined) raw[key] = value;
  }
  const body = validateTimelineUpdate(raw);

  const previousImage = parseJson(row.image);
  const newImage = imageFile ? await storeImage(ctx, imageFile, formFiles(form, 'imageThumb')[0] || null) : null;

  const next = {
    title: body.title !== undefined ? body.title : row.title,
    description: body.description !== undefined ? body.description : row.description,
    date: body.date !== undefined ? body.date : row.date,
    location: body.location !== undefined ? body.location : row.location,
    type: body.type !== undefined ? body.type : row.type,
    image: row.image,
  };

  if (newImage) next.image = JSON.stringify(newImage);
  else if (body.removeImage === true) next.image = null;

  const now = nowIso();
  try {
    await db
      .prepare(
        `UPDATE timeline_events
         SET title = ?, description = ?, date = ?, location = ?, type = ?, image = ?, updated_at = ?
         WHERE id = ?`
      )
      .bind(next.title, next.description, next.date, next.location, next.type, next.image, now, row.id)
      .run();
  } catch (error) {
    if (newImage) await deleteImage(ctx, newImage);
    throw error;
  }

  if (previousImage?.publicId && (newImage || body.removeImage === true)) {
    await deleteImage(ctx, previousImage);
  }

  const updated = await db.prepare('SELECT * FROM timeline_events WHERE id = ?').bind(row.id).first();
  return respond(ctx, { success: true, message: 'That chapter has been updated.', data: mapTimelineEvent(updated) });
}

/** DELETE /api/timeline/:id */
export async function deleteEvent(ctx) {
  await requireAuth(ctx);
  const db = getDB(ctx.env);
  const row = await db.prepare('SELECT * FROM timeline_events WHERE id = ?').bind(ctx.params.id).first();
  if (!row) throw ApiError.notFound('That timeline moment could not be found.');

  await db.prepare('DELETE FROM timeline_events WHERE id = ?').bind(row.id).run();
  const image = parseJson(row.image);
  if (image?.publicId) await deleteImage(ctx, image);

  return respond(ctx, { success: true, message: 'That chapter has been removed.', data: { _id: row.id } });
}
