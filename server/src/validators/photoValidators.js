import { z } from 'zod';
import { optionalBoolean, optionalDate, trimmedOptional, trimmedRequired } from './common.js';
import { PHOTO_CATEGORIES } from '../models/Photo.js';

const categorySchema = z.enum(PHOTO_CATEGORIES, {
  errorMap: () => ({ message: `Category must be one of: ${PHOTO_CATEGORIES.join(', ')}.` }),
});

export const createPhotoSchema = z.object({
  title: trimmedRequired(140, 'Title'),
  description: trimmedOptional(2000, 'Description'),
  category: categorySchema.optional(),
  takenAt: optionalDate('Memory date'),
  location: trimmedOptional(140, 'Location'),
  favorite: optionalBoolean(),
});

export const updatePhotoSchema = z.object({
  title: trimmedRequired(140, 'Title').optional(),
  description: trimmedOptional(2000, 'Description'),
  category: categorySchema.optional(),
  takenAt: optionalDate('Memory date'),
  location: trimmedOptional(140, 'Location'),
  favorite: optionalBoolean(),
  // Image management flags: validated here so Zod does not strip them.
  replaceImages: optionalBoolean(),
  removeImageIds: z.string().max(4000, 'Too many images listed for removal.').optional(),
});

export const photoQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  category: z.string().trim().optional(),
  favorite: z.enum(['true', 'false']).optional(),
  sort: z.enum(['newest', 'oldest', 'title']).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});
