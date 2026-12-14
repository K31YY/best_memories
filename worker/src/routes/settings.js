// /api/settings — the public couple profile (names, tagline, anniversary, hero photo).

import { field, files as formFiles, readForm, respond } from '../http.js';
import { getDB, getSettingsRow, mapSettings, nowIso } from '../db.js';
import { requireAuth } from '../session.js';
import { deleteImage, storeImage } from '../storage.js';
import { validateSettingsUpdate } from '../validate.js';

function parseJson(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

/** GET /api/settings */
export async function getSettings(ctx) {
  const row = await getSettingsRow(ctx.env);
  return respond(ctx, { success: true, data: mapSettings(row) });
}

/** PUT /api/settings (multipart, optional `image` for the hero photo) */
export async function updateSettings(ctx) {
  await requireAuth(ctx);
  const form = await readForm(ctx);
  const rawFields = {
    yourName: field(form, 'yourName'),
    partnerName: field(form, 'partnerName'),
    anniversaryDate: field(form, 'anniversaryDate'),
    tagline: field(form, 'tagline'),
    removeHeroImage: field(form, 'removeHeroImage'),
  };
  const raw = {};
  for (const [key, value] of Object.entries(rawFields)) {
    if (value !== undefined) raw[key] = value;
  }
  const values = validateSettingsUpdate(raw);

  const imageFile = formFiles(form, 'image')[0] || null;
  const thumbFile = formFiles(form, 'imageThumb')[0] || null;
  const newImage = imageFile ? await storeImage(ctx, imageFile, thumbFile) : null;

  const db = getDB(ctx.env);
  const row = await getSettingsRow(ctx.env);
  const previousImage = parseJson(row.hero_image);

  const next = {
    your_name: values.yourName !== undefined ? values.yourName : row.your_name,
    partner_name: values.partnerName !== undefined ? values.partnerName : row.partner_name,
    anniversary_date: values.anniversaryDate !== undefined ? values.anniversaryDate : row.anniversary_date,
    tagline: values.tagline !== undefined ? values.tagline : row.tagline,
    hero_image: row.hero_image,
  };

  if (newImage) next.hero_image = JSON.stringify(newImage);
  else if (values.removeHeroImage === true) next.hero_image = null;

  try {
    await db
      .prepare(
        `UPDATE settings SET your_name = ?, partner_name = ?, anniversary_date = ?, tagline = ?, hero_image = ?, updated_at = ?
         WHERE key = ?`
      )
      .bind(next.your_name, next.partner_name, next.anniversary_date, next.tagline, next.hero_image, nowIso(), 'couple')
      .run();
  } catch (error) {
    if (newImage) await deleteImage(ctx, newImage);
    throw error;
  }

  if (previousImage?.publicId && (newImage || values.removeHeroImage === true)) {
    await deleteImage(ctx, previousImage);
  }

  const updated = await db.prepare('SELECT * FROM settings WHERE key = ?').bind('couple').first();
  return respond(ctx, { success: true, message: 'Your couple profile has been updated.', data: mapSettings(updated) });
}
