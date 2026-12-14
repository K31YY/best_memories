import ApiError from '../utils/ApiError.js';

/**
 * Validates a request section against a Zod schema and replaces it with the
 * parsed (typed, stripped) value.
 */
export const validate =
  (schema, source = 'body') =>
  (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message,
      }));
      return next(ApiError.validation(details[0]?.message || 'Please check the highlighted fields.', details));
    }
    req[source] = result.data;
    next();
  };

export default validate;
