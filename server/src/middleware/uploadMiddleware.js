import multer from 'multer';
import config from '../config/env.js';
import ApiError from '../utils/ApiError.js';

const MIME_ALLOWLIST = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

const storage = multer.memoryStorage();

const uploader = multer({
  storage,
  limits: {
    fileSize: config.uploads.maxFileSizeMb * 1024 * 1024,
    // Routes also accept optional client-made thumbnails, so the total file
    // count can be twice the per-field limit.
    files: config.uploads.maxFiles * 2,
    fields: 30,
  },
  fileFilter: (_req, file, cb) => {
    if (!MIME_ALLOWLIST.has(file.mimetype)) {
      cb(ApiError.badRequest('Only JPG, PNG and WebP images are allowed.'));
      return;
    }
    cb(null, true);
  },
});

// The browser sends thumbnails (`thumbs` / `imageThumb`) for hosts without an
// image codec. This host uses Sharp, so those fields are accepted and ignored
// instead of being rejected as unexpected multipart fields.

const uploadPhotoFields = uploader.fields([
  { name: 'images', maxCount: config.uploads.maxFiles },
  { name: 'thumbs', maxCount: config.uploads.maxFiles },
]);

/** Accepts `images` (multiple), optionally followed by `thumbs`. */
export const uploadImages = (req, res, next) =>
  uploadPhotoFields(req, res, (error) => {
    if (error) return next(error);
    req.files = req.files?.images || [];
    next();
  });

const uploadSingleFields = uploader.fields([
  { name: 'image', maxCount: 1 },
  { name: 'imageThumb', maxCount: 1 },
]);

/** Accepts `image` (single), optionally followed by `imageThumb`. */
export const uploadSingleImage = (req, res, next) =>
  uploadSingleFields(req, res, (error) => {
    if (error) return next(error);
    req.file = req.files?.image?.[0];
    next();
  });

export const uploadMixedImages = uploader.fields([
  { name: 'images', maxCount: config.uploads.maxFiles },
  { name: 'image', maxCount: 1 },
  { name: 'thumbs', maxCount: config.uploads.maxFiles },
  { name: 'imageThumb', maxCount: 1 },
]);

export default uploader;
