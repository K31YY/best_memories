import { z } from 'zod';
import { optionalBoolean, optionalDate, trimmedOptional, trimmedRequired } from './common.js';

export const createLetterSchema = z.object({
  title: trimmedRequired(140, 'Title'),
  body: z
    .string({ required_error: 'A letter needs some words.' })
    .trim()
    .min(1, 'A letter needs some words.')
    .max(20000, 'That letter is a little too long.'),
  from: trimmedOptional(80, 'From'),
  to: trimmedOptional(80, 'To'),
  writtenAt: optionalDate('Letter date'),
  isSealed: optionalBoolean(),
});

export const updateLetterSchema = createLetterSchema.partial();
