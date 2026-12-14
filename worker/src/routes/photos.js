// /api/photos/* handlers (multipart uploads stored on R2, metadata on D1).

import { ApiError, field, files as formFiles, getConfig, readForm, respond } from '../http.js';
import { getDB, mapPhoto, newId, nowIso } from '../db.js';
import { requireAuth } from '../session.js';
import { deleteImages, serveImage, uploadImages } from '../storage.js';
import { validatePhotoCreate, validatePhotoQuery, validatePhotoUpdate } from '../validate.js';

const EDITABLE_FORM_FIELDS = ['title', 'description', 'category', 'takenAt', 'location', 'favorite', 'replaceImages', 'removeImageIds'];

const parseImages = (value) => {
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

function pairUploads(ctx, form, fileList) {
  const config = getConfig(ctx.env);
  if (fileList.length > config.uploads.maxFiles) {
    throw ApiError.tooLarge(`You can upload up to ${config.uploads.maxFiles} images at once.`);
  }
  const thumbs = formFiles(form, 'thumbs');
  const aligned = thumbs.length === fileList.length;
  return fileList.map((file, index) => ({ file, thumb: aligned ? thumbs[index] : null }));
}

/** GET /api/photos */
export async function listPhotos(ctx) {
  const query = validatePhotoQuery(ctx.url.searchParams);
  const page = query.page ?? 1;
  const limit = query.limit ?? 60;
  const sort = query.sort ?? 'newest';

  const where = [];
  const binds = [];
  if (query.category) {
    where.push('category = ?');
    binds.push(query.category);
  }
  if (query.favorite !== undefined) {
    where.push('favorite = ?');
    binds.push(query.favorite ? 1 : 0);
  }
  if (query.q) {
    const like = `%${query.q.replace(/[\\%_]/g, '\\$&')}%`;
    where.push("(title LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\' OR location LIKE ? ESCAPE '\\')");
    binds.push(like, like, like);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const orderSql =
    sort === 'oldest'
      ? 'ORDER BY taken_at ASC, created_at ASC'
      : sort === 'title'
        ? 'ORDER BY title COLLATE NOCASE ASC'
        : 'ORDER BY taken_at DESC, created_at DESC';

  const db = getDB(ctx.env);
  const skip = (page - 1) * limit;
  const [rows, countRow] = await Promise.all([
    db.prepare(`SELECT * FROM photos ${whereSql} ${orderSql} LIMIT ? OFFSET ?`).bind(...binds, limit, skip).all(),
    db.prepare(`SELECT COUNT(*) AS count FROM photos ${whereSql}`).bind(...binds).first(),
  ]);

  const photos = (rows.results || []).map(mapPhoto);
  const total = Number(countRow?.count || 0);
  return respond(ctx, {
    success: true,
    data: photos,
    meta: {
      total,
      page,
      limit,
      pages: Math.max(1, Math.ceil(total / limit)),
      hasMore: skip + photos.length < total,
    },
  });
}

/** GET /api/photos/:id */
export async function getPhoto(ctx) {
  const row = await getDB(ctx.env).prepare('SELECT * FROM photos WHERE id = ?').bind(ctx.params.id).first();
  if (!row) throw ApiError.notFound('That memory could not be found.');
  return respond(ctx, { success: true, data: mapPhoto(row) });
}

/** POST /api/photos (multipart) */
export async function createPhoto(ctx) {
  const user = await requireAuth(ctx);
  const form = await readForm(ctx);
  const fileList = formFiles(form, 'images');
  const uploads = pairUploads(ctx, form, fileList);

  const values = validatePhotoCreate({
    title: field(form, 'title'),
    description: field(form, 'description'),
    category: field(form, 'category'),
    takenAt: field(form, 'takenAt'),
    location: field(form, 'location'),
    favorite: field(form, 'favorite'),
  });
  if (!uploads.length) throw ApiError.badRequest('Please choose at least one photo to upload.');

  const stored = await uploadImages(ctx, uploads);
  const db = getDB(ctx.env);
  const id = newId();
  const now = nowIso();
  try {
    await db
      .prepare(
        `INSERT INTO photos (id, title, description, category, taken_at, location, images, favorite, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        id,
        values.title,
        values.description,
        values.category,
        values.takenAt,
        values.location,
        JSON.stringify(stored),
        values.favorite ? 1 : 0,
        user.id,
        now,
        now
      )
      .run();
  } catch (error) {
    await deleteImages(ctx, stored);
    throw error;
  }

  const row = await db.prepare('SELECT * FROM photos WHERE id = ?').bind(id).first();
  return respond(ctx, { success: true, message: 'A new memory has been saved.', data: mapPhoto(row) }, 201);
}

/** PUT /api/photos/:id (multipart or JSON) */
export async function updatePhoto(ctx) {
  await requireAuth(ctx);
  const db = getDB(ctx.env);
  const row = await db.prepare('SELECT * FROM photos WHERE id = ?').bind(ctx.params.id).first();
  if (!row) throw ApiError.notFound('That memory could not be found.');

  const form = await readForm(ctx);
  const fileList = formFiles(form, 'images');
  const uploads = pairUploads(ctx, form, fileList);

  const raw = {};
  for (const key of EDITABLE_FORM_FIELDS) {
    const value = field(form, key);
    if (value !== undefined) raw[key] = value;
  }
  const body = validatePhotoUpdate(raw);

  let removeIds = [];
  if (body.removeImageIds) {
    try {
      const parsed = JSON.parse(body.removeImageIds);
      removeIds = Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      throw ApiError.badRequest('The list of images to remove is invalid.');
    }
  }

  const currentImages = parseImages(row.images);
  let keptImages = currentImages.slice();
  if (removeIds.length) keptImages = keptImages.filter((image) => !removeIds.includes(String(image._id)));
  if (body.replaceImages === true) keptImages = [];

  const removedImages = currentImages.filter(
    (image) => !keptImages.some((kept) => String(kept._id) === String(image._id))
  );

  const newImages = uploads.length ? await uploadImages(ctx, uploads) : [];
  const nextImages = [...keptImages, ...newImages];
  if (!nextImages.length) {
    await deleteImages(ctx, newImages);
    throw ApiError.badRequest('A memory needs at least one photo — upload a new one before removing the rest.');
  }

  const next = {
    title: body.title !== undefined ? body.title : row.title,
    description: body.description !== undefined ? body.description : row.description,
    category: body.category !== undefined ? body.category : row.category,
    taken_at: body.takenAt !== undefined ? body.takenAt : row.taken_at,
    location: body.location !== undefined ? body.location : row.location,
    favorite: body.favorite !== undefined ? body.favorite : Boolean(row.favorite),
  };
  const now = nowIso();

  try {
    await db
      .prepare(
        `UPDATE photos
         SET title = ?, description = ?, category = ?, taken_at = ?, location = ?, images = ?, favorite = ?, updated_at = ?
         WHERE id = ?`
      )
      .bind(
        next.title,
        next.description,
        next.category,
        next.taken_at,
        next.location,
        JSON.stringify(nextImages),
        next.favorite ? 1 : 0,
        now,
        row.id
      )
      .run();
  } catch (error) {
    await deleteImages(ctx, newImages);
    throw error;
  }

  await deleteImages(ctx, removedImages);

  const updated = await db.prepare('SELECT * FROM photos WHERE id = ?').bind(row.id).first();
  return respond(ctx, { success: true, message: 'Your memory has been updated.', data: mapPhoto(updated) });
}

/** DELETE /api/photos/:id */
export async function deletePhoto(ctx) {
  await requireAuth(ctx);
  const db = getDB(ctx.env);
  const row = await db.prepare('SELECT * FROM photos WHERE id = ?').bind(ctx.params.id).first();
  if (!row) throw ApiError.notFound('That memory could not be found.');

  await db.prepare('DELETE FROM photos WHERE id = ?').bind(row.id).run();
  await deleteImages(ctx, parseImages(row.images));

  return respond(ctx, { success: true, message: 'That memory has been removed.', data: { _id: row.id } });
}

/** GET /api/photos/image/:filename — public image delivery from R2. */
export async function servePhotoImage(ctx) {
  return serveImage(ctx, ctx.params.filename);
}
