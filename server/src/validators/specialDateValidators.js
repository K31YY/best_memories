import { z } from 'zod';
import { optionalBoolean, requiredDate, trimmedOptional, trimmedRequired } from './common.js';
import { SPECIAL_DATE_TYPES } from '../models/SpecialDate.js';

const typeSchema = z.enum(SPECIAL_DATE_TYPES, {
  errorMap: () => ({ message: `Type must be one of: ${SPECIAL_DATE_TYPES.join(', ')}.` }),
});

export const createSpecialDateSchema = z.object({
  title: trimmedRequired(140, 'Title'),
  date: requiredDate('Date'),
  type: typeSchema.optional(),
  description: trimmedOptional(1000, 'Description'),
  emoji: trimmedOptional(8, 'Emoji'),
  recurring: optionalBoolean(),
});

export const updateSpecialDateSchema = createSpecialDateSchema.partial();
