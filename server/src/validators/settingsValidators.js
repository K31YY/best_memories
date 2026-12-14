import { z } from 'zod';
import { optionalDate, trimmedOptional, trimmedRequired } from './common.js';

export const updateSettingsSchema = z.object({
  yourName: trimmedRequired(80, 'Your name').optional(),
  partnerName: trimmedRequired(80, 'Partner name').optional(),
  anniversaryDate: optionalDate('Anniversary date'),
  tagline: trimmedOptional(200, 'Tagline'),
  removeHeroImage: z
    .preprocess((value) => (value === 'true' || value === true ? true : undefined), z.boolean().optional()),
});
