import multer from 'multer';
import config from '../config/env.js';
import ApiError from '../utils/ApiError.js';

const MIME_ALLOWLIST = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

const storage = multer.memoryStorage();

const uploader = multer({
  storage,
  limits: {
    fileSize: config.uploads.maxFileSizeMb * 1024 * 1024,
    files: config.uploads.maxFiles,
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

/** Accepts `images` (multiple) plus `image` (single) multipart fields. */
export const uploadImages = uploader.array('images', config.uploads.maxFiles);
export const uploadSingleImage = uploader.single('image');
export const uploadMixedImages = uploader.fields([
  { name: 'images', maxCount: config.uploads.maxFiles },
  { name: 'image', maxCount: 1 },
]);

export default uploader;
