import { z } from 'zod';
import { optionalBoolean, requiredDate, trimmedOptional, trimmedRequired } from './common.js';
import { TIMELINE_TYPES } from '../models/TimelineEvent.js';

const typeSchema = z.enum(TIMELINE_TYPES, {
  errorMap: () => ({ message: `Type must be one of: ${TIMELINE_TYPES.join(', ')}.` }),
});

export const createTimelineSchema = z.object({
  title: trimmedRequired(140, 'Title'),
  description: trimmedOptional(2000, 'Description'),
  date: requiredDate('Date'),
  location: trimmedOptional(140, 'Location'),
  type: typeSchema.optional(),
});

export const updateTimelineSchema = z.object({
  title: trimmedRequired(140, 'Title').optional(),
  description: trimmedOptional(2000, 'Description'),
  date: requiredDate('Date').optional(),
  location: trimmedOptional(140, 'Location'),
  type: typeSchema.optional(),
  removeImage: optionalBoolean(),
});
