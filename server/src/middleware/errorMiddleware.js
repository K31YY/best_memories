import multer from 'multer';
import config from '../config/env.js';
import ApiError from '../utils/ApiError.js';

export function notFound(req, _res, next) {
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} does not exist.`));
}

const mapError = (err) => {
  if (err instanceof ApiError) {
    return { status: err.statusCode, message: err.message, details: err.details };
  }

  if (err instanceof multer.MulterError) {
    const messages = {
      LIMIT_FILE_SIZE: `Each image must be smaller than ${config.uploads.maxFileSizeMb}MB.`,
      LIMIT_FILE_COUNT: `You can upload up to ${config.uploads.maxFiles} images at once.`,
      LIMIT_UNEXPECTED_FILE: 'Unexpected file field in the upload.',
      LIMIT_FIELD_COUNT: 'Too many form fields in the upload.',
    };
    return { status: 413, message: messages[err.code] || 'Upload failed. Please try again.' };
  }

  if (err.name === 'ValidationError' && err.errors) {
    const details = Object.values(err.errors).map((item) => ({
      field: item.path,
      message: item.message,
    }));
    return { status: 422, message: details[0]?.message || 'Validation failed.', details };
  }

  if (err.name === 'CastError') {
    return { status: 400, message: `Invalid value for "${err.path}".` };
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    return { status: 409, message: `That ${field} is already taken.` };
  }

  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return { status: 401, message: 'Your session has expired. Please log in again.' };
  }

  if (err.type === 'entity.too.large') {
    return { status: 413, message: 'That request was too large.' };
  }

  if (err.type === 'entity.parse.failed') {
    return { status: 400, message: 'Malformed JSON in the request body.' };
  }

  return {
    status: 500,
    message: config.isProd ? 'Something went wrong on our side.' : err.message || 'Something went wrong.',
  };
};

/* eslint-disable no-unused-vars */
export function errorHandler(err, req, res, _next) {
  const { status, message, details } = mapError(err);

  if (status >= 500) {
    console.error(`[error] ${req.method} ${req.originalUrl}`, err);
  }

  if (res.headersSent) return;

  res.status(status).json({
    success: false,
    message,
    ...(details ? { errors: details } : {}),
  });
}

export default errorHandler;
