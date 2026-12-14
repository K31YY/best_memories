// Hand-written validators that mirror the Zod rules the Express API used, so
// the browser receives the same error messages and status codes (422 with a
// `field` per issue). Kept dependency-free to keep the Worker bundle tiny.

import { ApiError } from './http.js';

export const PHOTO_CATEGORIES = ['First Date', 'Travel', 'Birthday', 'Anniversary', 'Daily Memories', 'Special Moments'];
export const TIMELINE_TYPES = ['Met', 'First Date', 'First Photo', 'Trip', 'Birthday', 'Anniversary', 'Milestone', 'Just Because'];
export const SPECIAL_DATE_TYPES = ['anniversary', 'birthday', 'milestone', 'custom'];

export const fieldError = (field, messageText) => ApiError.validation(messageText, [{ field, message: messageText }]);

/** Required, trimmed string with a min length of 1 and a max length. */
export function requiredString(value, max, label, fieldName) {
  if (value === undefined || value === null) throw fieldError(fieldName, `${label} is required.`);
  if (typeof value !== 'string') throw fieldError(fieldName, `${label} must be text.`);
  const trimmed = value.trim();
  if (!trimmed) throw fieldError(fieldName, `${label} is required.`);
  if (trimmed.length > max) throw fieldError(fieldName, `${label} must be at most ${max} characters.`);
  return trimmed;
}

/** Optional, trimmed string; empty values become undefined so edits keep old data. */
export function optionalString(value, max, label, fieldName) {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') throw fieldError(fieldName, `${label} must be text.`);
  const trimmed = value.trim();
  if (trimmed === '') return undefined;
  if (trimmed.length > max) throw fieldError(fieldName, `${label} must be at most ${max} characters.`);
  return trimmed;
}

export function optionalEmail(value, fieldName = 'email', requiredMessage = undefined) {
  if (value === undefined || value === null) {
    if (requiredMessage) throw fieldError(fieldName, requiredMessage);
    return undefined;
  }
  if (typeof value !== 'string') throw fieldError(fieldName, 'Please enter a valid email address.');
  const email = value.trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw fieldError(fieldName, 'Please enter a valid email address.');
  return email;
}

export function optionalDate(value, label, fieldName) {
  if (value === undefined || value === null || value === '') return undefined;
  const parsed = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(parsed.getTime())) throw fieldError(fieldName, `${label} is not a valid date.`);
  return parsed;
}

export function requiredDate(value, label, fieldName) {
  if (value === undefined || value === null || value === '') throw fieldError(fieldName, `${label} is required.`);
  const parsed = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(parsed.getTime())) throw fieldError(fieldName, `${label} is not a valid date.`);
  return parsed;
}

export function optionalBoolean(value, fieldName) {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  const normalized = String(value).toLowerCase();
  if (['true', '1', 'yes', 'on'].includes(normalized)) return true;
  if (['false', '0', 'no', 'off'].includes(normalized)) return false;
  throw fieldError(fieldName, 'Expected true or false.');
}

export function optionalEnum(value, allowed, label, fieldName) {
  if (value === undefined || value === null) return undefined;
  const text = String(value);
  if (!allowed.includes(text)) throw fieldError(fieldName, `${label} must be one of: ${allowed.join(', ')}.`);
  return text;
}

export const toIso = (date) => (date instanceof Date ? date.toISOString() : new Date(date).toISOString());

// ─── Resource schemas ───────────────────────────────────────────────────────

export function validatePhotoCreate(body) {
  return {
    title: requiredString(body.title, 140, 'Title', 'title'),
    description: optionalString(body.description, 2000, 'Description', 'description') ?? '',
    category: optionalEnum(body.category, PHOTO_CATEGORIES, 'Category', 'category') ?? 'Daily Memories',
    takenAt: (optionalDate(body.takenAt, 'Memory date', 'takenAt') ?? new Date()).toISOString(),
    location: optionalString(body.location, 140, 'Location', 'location') ?? '',
    favorite: optionalBoolean(body.favorite, 'favorite') ?? false,
  };
}

export function validatePhotoUpdate(body) {
  const out = {};
  if (body.title !== undefined) out.title = requiredString(body.title, 140, 'Title', 'title');
  if (body.description !== undefined) out.description = optionalString(body.description, 2000, 'Description', 'description');
  if (body.category !== undefined) out.category = optionalEnum(body.category, PHOTO_CATEGORIES, 'Category', 'category');
  if (body.takenAt !== undefined) out.takenAt = optionalDate(body.takenAt, 'Memory date', 'takenAt')?.toISOString();
  if (body.location !== undefined) out.location = optionalString(body.location, 140, 'Location', 'location');
  if (body.favorite !== undefined) out.favorite = optionalBoolean(body.favorite, 'favorite');
  if (body.replaceImages !== undefined) out.replaceImages = optionalBoolean(body.replaceImages, 'replaceImages');
  if (body.removeImageIds !== undefined) {
    if (typeof body.removeImageIds !== 'string') throw fieldError('removeImageIds', 'The list of images to remove is invalid.');
    if (body.removeImageIds.length > 4000) throw fieldError('removeImageIds', 'Too many images listed for removal.');
    out.removeImageIds = body.removeImageIds;
  }
  return out;
}

export function validatePhotoQuery(searchParams) {
  const out = {};
  const q = searchParams.get('q');
  if (q !== null && q !== undefined) {
    const trimmed = String(q).trim();
    if (trimmed.length > 120) throw fieldError('q', 'Search is too long.');
    if (trimmed) out.q = trimmed;
  }
  const category = searchParams.get('category');
  if (category !== null && category.trim() !== '') out.category = category.trim();
  const favorite = searchParams.get('favorite');
  if (favorite !== null && favorite !== '') {
    if (favorite !== 'true' && favorite !== 'false') throw fieldError('favorite', 'Expected true or false.');
    out.favorite = favorite === 'true';
  }
  const sort = searchParams.get('sort');
  if (sort !== null && sort !== '') {
    if (!['newest', 'oldest', 'title'].includes(sort)) throw fieldError('sort', 'Sort must be one of: newest, oldest, title.');
    out.sort = sort;
  }
  const page = searchParams.get('page');
  if (page !== null && page !== '') {
    const value = Number(page);
    if (!Number.isInteger(value) || value < 1) throw fieldError('page', 'Page must be a whole number of at least 1.');
    out.page = value;
  }
  const limit = searchParams.get('limit');
  if (limit !== null && limit !== '') {
    const value = Number(limit);
    if (!Number.isInteger(value) || value < 1 || value > 200) throw fieldError('limit', 'Limit must be between 1 and 200.');
    out.limit = value;
  }
  return out;
}

export function validateTimelineCreate(body) {
  return {
    title: requiredString(body.title, 140, 'Title', 'title'),
    description: optionalString(body.description, 2000, 'Description', 'description') ?? '',
    date: toIso(requiredDate(body.date, 'Date', 'date')),
    location: optionalString(body.location, 140, 'Location', 'location') ?? '',
    type: optionalEnum(body.type, TIMELINE_TYPES, 'Type', 'type') ?? 'Milestone',
  };
}

export function validateTimelineUpdate(body) {
  const out = {};
  if (body.title !== undefined) out.title = requiredString(body.title, 140, 'Title', 'title');
  if (body.description !== undefined) out.description = optionalString(body.description, 2000, 'Description', 'description');
  if (body.date !== undefined) out.date = toIso(requiredDate(body.date, 'Date', 'date'));
  if (body.location !== undefined) out.location = optionalString(body.location, 140, 'Location', 'location');
  if (body.type !== undefined) out.type = optionalEnum(body.type, TIMELINE_TYPES, 'Type', 'type');
  if (body.removeImage !== undefined) out.removeImage = optionalBoolean(body.removeImage, 'removeImage');
  return out;
}

function validateLetterFields(body, partial) {
  const out = {};
  if (!partial || body.title !== undefined) out.title = requiredString(body.title, 140, 'Title', 'title');
  if (!partial || body.body !== undefined) {
    if (typeof body.body !== 'string' || !body.body.trim()) throw fieldError('body', 'A letter needs some words.');
    const text = body.body.trim();
    if (text.length > 20000) throw fieldError('body', 'That letter is a little too long.');
    out.body = text;
  }
  if (body.from !== undefined) {
    out.from = optionalString(body.from, 80, 'From', 'from');
    if (!partial) out.from = out.from ?? '';
  } else if (!partial) out.from = '';
  if (body.to !== undefined) {
    out.to = optionalString(body.to, 80, 'To', 'to');
    if (!partial) out.to = out.to ?? '';
  } else if (!partial) out.to = '';
  if (body.writtenAt !== undefined) {
    const date = optionalDate(body.writtenAt, 'Letter date', 'writtenAt');
    if (date) out.writtenAt = date.toISOString();
  } else if (!partial) out.writtenAt = new Date().toISOString();
  if (body.isSealed !== undefined) {
    const sealed = optionalBoolean(body.isSealed, 'isSealed');
    if (sealed !== undefined) out.isSealed = sealed;
  } else if (!partial) out.isSealed = false;
  return out;
}

export const validateLetterCreate = (body) => validateLetterFields(body, false);
export const validateLetterUpdate = (body) => validateLetterFields(body, true);

export function validateSpecialDateCreate(body) {
  return {
    title: requiredString(body.title, 140, 'Title', 'title'),
    date: toIso(requiredDate(body.date, 'Date', 'date')),
    type: optionalEnum(body.type, SPECIAL_DATE_TYPES, 'Type', 'type') ?? 'custom',
    description: optionalString(body.description, 1000, 'Description', 'description') ?? '',
    emoji: optionalString(body.emoji, 8, 'Emoji', 'emoji') ?? '💖',
    recurring: optionalBoolean(body.recurring, 'recurring') ?? true,
  };
}

export function validateSpecialDateUpdate(body) {
  const out = {};
  if (body.title !== undefined) out.title = requiredString(body.title, 140, 'Title', 'title');
  if (body.date !== undefined) out.date = toIso(requiredDate(body.date, 'Date', 'date'));
  if (body.type !== undefined) out.type = optionalEnum(body.type, SPECIAL_DATE_TYPES, 'Type', 'type');
  if (body.description !== undefined) out.description = optionalString(body.description, 1000, 'Description', 'description');
  if (body.emoji !== undefined) out.emoji = optionalString(body.emoji, 8, 'Emoji', 'emoji');
  if (body.recurring !== undefined) out.recurring = optionalBoolean(body.recurring, 'recurring');
  return out;
}

export function validateSettingsUpdate(body) {
  const out = {};
  if (body.yourName !== undefined) out.yourName = requiredString(body.yourName, 80, 'Your name', 'yourName');
  if (body.partnerName !== undefined) out.partnerName = requiredString(body.partnerName, 80, 'Partner name', 'partnerName');
  if (body.anniversaryDate !== undefined) {
    const date = optionalDate(body.anniversaryDate, 'Anniversary date', 'anniversaryDate');
    if (date) out.anniversaryDate = date.toISOString();
  }
  if (body.tagline !== undefined) out.tagline = optionalString(body.tagline, 200, 'Tagline', 'tagline');
  // Mirrors the Zod preprocess: only the literal "true" removes the hero image.
  out.removeHeroImage = body.removeHeroImage === 'true' || body.removeHeroImage === true ? true : undefined;
  return out;
}

export function validateLogin(body) {
  const email = optionalEmail(body.email, 'email', 'Email is required.');
  if (body.password === undefined || body.password === null) throw fieldError('password', 'Password is required.');
  if (typeof body.password !== 'string') throw fieldError('password', 'Password is required.');
  if (body.password.length < 1) throw fieldError('password', 'Password is required.');
  if (body.password.length > 200) throw fieldError('password', 'Password is too long.');
  return { email, password: body.password };
}

export function validateChangePassword(body) {
  const currentPassword = requiredString(body.currentPassword, 200, 'Current password', 'currentPassword');
  if (body.newPassword === undefined || body.newPassword === null || body.newPassword === '') {
    throw fieldError('newPassword', 'New password is required.');
  }
  if (typeof body.newPassword !== 'string') throw fieldError('newPassword', 'New password is required.');
  if (body.newPassword.length < 8) throw fieldError('newPassword', 'Your new password needs at least 8 characters.');
  if (body.newPassword.length > 200) throw fieldError('newPassword', 'That password is too long.');
  if (body.newPassword === body.currentPassword) {
    throw fieldError('newPassword', 'Your new password must be different from the current one.');
  }
  return { currentPassword, newPassword: body.newPassword };
}

export function validateUpdateAccount(body) {
  const name = requiredString(body.name, 80, 'Name', 'name');
  const email = optionalEmail(body.email, 'email', 'Email is required.');
  return { name, email };
}
