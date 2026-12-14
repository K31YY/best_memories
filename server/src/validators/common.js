import { z } from 'zod';

/** Trims strings and converts empty values to undefined so optional fields stay optional. */
export const trimmedOptional = (max, label) =>
  z.preprocess(
    (value) => {
      if (value === null || value === undefined) return undefined;
      if (typeof value !== 'string') return value;
      const next = value.trim();
      return next === '' ? undefined : next;
    },
    z.string().max(max, `${label} must be at most ${max} characters.`).optional()
  );

export const trimmedRequired = (max, label) =>
  z.preprocess(
    (value) => (typeof value === 'string' ? value.trim() : value),
    z
      .string({ required_error: `${label} is required.`, invalid_type_error: `${label} must be text.` })
      .min(1, `${label} is required.`)
      .max(max, `${label} must be at most ${max} characters.`)
  );

export const optionalDate = (label = 'Date') =>
  z.preprocess(
    (value) => (value === '' || value === null || value === undefined ? undefined : value),
    z.coerce
      .date({ errorMap: () => ({ message: `${label} is not a valid date.` }) })
      .optional()
  );

export const requiredDate = (label = 'Date') =>
  z.preprocess(
    (value) => {
      if (value === '' || value === null || value === undefined) return undefined;
      return value instanceof Date ? value : new Date(String(value));
    },
    z.date({
      errorMap: (_issue, ctx) => ({
        message: ctx.data === undefined ? `${label} is required.` : `${label} is not a valid date.`,
      }),
    })
  );

export const optionalBoolean = () =>
  z.preprocess((value) => {
    if (value === undefined || value === null || value === '') return undefined;
    if (typeof value === 'boolean') return value;
    const normalized = String(value).toLowerCase();
    if (['true', '1', 'yes', 'on'].includes(normalized)) return true;
    if (['false', '0', 'no', 'off'].includes(normalized)) return false;
    return value;
  }, z.boolean({ invalid_type_error: 'Expected true or false.' }).optional());

export const objectIdString = (label = 'id') =>
  z.string().regex(/^[a-f\d]{24}$/i, `${label} is invalid.`);
