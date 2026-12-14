export class ApiError extends Error {
  constructor(statusCode, message, details = undefined) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace?.(this, this.constructor);
  }

  static badRequest(message = 'Invalid request', details) {
    return new ApiError(400, message, details);
  }

  static unauthorized(message = 'Please log in to continue') {
    return new ApiError(401, message);
  }

  static forbidden(message = 'You are not allowed to do that') {
    return new ApiError(403, message);
  }

  static notFound(message = 'Not found') {
    return new ApiError(404, message);
  }

  static conflict(message = 'Resource already exists') {
    return new ApiError(409, message);
  }

  static tooLarge(message = 'Uploaded file is too large') {
    return new ApiError(413, message);
  }

  static validation(message = 'Validation failed', details) {
    return new ApiError(422, message, details);
  }

  static internal(message = 'Something went wrong on our side') {
    return new ApiError(500, message);
  }

  static unavailable(message = 'This service is not configured') {
    return new ApiError(503, message);
  }
}

export default ApiError;
