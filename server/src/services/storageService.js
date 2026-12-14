import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { v2 as cloudinary } from 'cloudinary';
import config from '../config/env.js';
import ApiError from '../utils/ApiError.js';

const LOCAL_URL_PREFIX = '/api/photos/image/';

export const storageMode = config.cloudinary.enabled ? 'cloudinary' : 'local';

/** Local disk only works where the filesystem outlives the process. */
const assertStorageReady = () => {
  if (storageMode === 'local' && !config.uploads.localWritesEnabled) {
    throw ApiError.unavailable(
      'Image storage is not configured for this host. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET.'
    );
  }
};

if (config.cloudinary.enabled) {
  cloudinary.config({
    cloud_name: config.cloudinary.cloudName,
    api_key: config.cloudinary.apiKey,
    api_secret: config.cloudinary.apiSecret,
    secure: true,
  });
}

const toMb = (bytes) => `${(bytes / (1024 * 1024)).toFixed(2)}MB`;

async function assertValidImage(buffer) {
  let meta;
  try {
    meta = await sharp(buffer).metadata();
  } catch {
    throw ApiError.badRequest('That file does not look like a valid image.');
  }
  const format = (meta.format || '').toLowerCase();
  if (!['jpeg', 'jpg', 'png', 'webp'].includes(format)) {
    throw ApiError.badRequest('Only JPG, PNG and WebP images are allowed.');
  }
  if (!meta.width || !meta.height || meta.width < 20 || meta.height < 20) {
    throw ApiError.badRequest('That image is too small to keep as a memory.');
  }
  return { ...meta, format: format === 'jpg' ? 'jpeg' : format };
}

async function uploadToLocal(buffer, meta) {
  await fs.mkdir(config.uploads.dir, { recursive: true });
  const id = `${Date.now().toString(36)}-${crypto.randomBytes(8).toString('hex')}`;

  const mainBuffer = await sharp(buffer)
    .rotate()
    .resize({ width: config.uploads.maxWidth, height: config.uploads.maxWidth, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();

  const thumbBuffer = await sharp(buffer)
    .rotate()
    .resize({ width: config.uploads.thumbWidth, height: config.uploads.thumbWidth, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 76 })
    .toBuffer();

  await Promise.all([
    fs.writeFile(path.join(config.uploads.dir, `${id}.webp`), mainBuffer),
    fs.writeFile(path.join(config.uploads.dir, `${id}-thumb.webp`), thumbBuffer),
  ]);

  const outMeta = await sharp(mainBuffer).metadata();

  return {
    url: `${LOCAL_URL_PREFIX}${id}.webp`,
    thumbUrl: `${LOCAL_URL_PREFIX}${id}-thumb.webp`,
    publicId: id,
    width: outMeta.width,
    height: outMeta.height,
    format: 'webp',
    bytes: mainBuffer.length + thumbBuffer.length,
    provider: 'local',
  };
}

function uploadToCloudinary(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: config.cloudinary.folder,
        resource_type: 'image',
        format: 'webp',
        transformation: [{ width: config.uploads.maxWidth, crop: 'limit', quality: 'auto:good' }],
      },
      (error, result) => {
        if (error || !result) {
          reject(ApiError.internal('Cloudinary upload failed. Please try again.'));
          return;
        }
        const thumbUrl = result.secure_url.replace('/upload/', `/upload/w_${config.uploads.thumbWidth},c_limit,q_auto/`);
        resolve({
          url: result.secure_url,
          thumbUrl,
          publicId: result.public_id,
          width: result.width,
          height: result.height,
          format: result.format,
          bytes: result.bytes,
          provider: 'cloudinary',
        });
      }
    );
    stream.end(buffer);
  });
}

/** Validates + stores a single image buffer, returning its stored metadata. */
export async function uploadImage(buffer) {
  assertStorageReady();
  if (!buffer?.length) throw ApiError.badRequest('The uploaded file is empty.');
  if (buffer.length > config.uploads.maxFileSizeMb * 1024 * 1024) {
    throw ApiError.tooLarge(`Each image must be smaller than ${config.uploads.maxFileSizeMb}MB (got ${toMb(buffer.length)}).`);
  }
  const meta = await assertValidImage(buffer);
  return storageMode === 'cloudinary' ? uploadToCloudinary(buffer) : uploadToLocal(buffer, meta);
}

/** Stores many images sequentially, cleaning up already-stored files on failure. */
export async function uploadImages(buffers = []) {
  if (!buffers.length) throw ApiError.badRequest('Please choose at least one image.');
  const stored = [];
  try {
    for (const buffer of buffers) {
      stored.push(await uploadImage(buffer));
    }
    return stored;
  } catch (error) {
    await Promise.allSettled(stored.map((image) => deleteImage(image.publicId, image.provider)));
    throw error;
  }
}

/** Best-effort removal from whichever storage provider holds the file. */
export async function deleteImage(publicId, provider = storageMode) {
  if (!publicId) return;
  try {
    if (provider === 'cloudinary' && config.cloudinary.enabled) {
      await cloudinary.uploader.destroy(publicId, { invalidate: true });
      return;
    }
    if (provider === 'local') {
      const safeId = path.basename(String(publicId));
      await Promise.allSettled([
        fs.rm(path.join(config.uploads.dir, `${safeId}.webp`), { force: true }),
        fs.rm(path.join(config.uploads.dir, `${safeId}-thumb.webp`), { force: true }),
      ]);
    }
  } catch (error) {
    console.warn(`[storage] could not delete ${publicId}: ${error.message}`);
  }
}

export async function deleteImages(images = []) {
  await Promise.allSettled(images.map((image) => deleteImage(image.publicId, image.provider)));
}

/** Resolves a local upload filename to an absolute path, rejecting traversal. */
export function resolveLocalImagePath(filename) {
  const base = path.basename(String(filename || ''));
  if (!/^[a-zA-Z0-9_-]+\.webp$/.test(base)) return null;
  const absolute = path.join(config.uploads.dir, base);
  if (!absolute.startsWith(config.uploads.dir)) return null;
  return absolute;
}

export const storageInfo = () => ({
  mode: storageMode,
  writable: storageMode === 'cloudinary' || config.uploads.localWritesEnabled,
  cloudinaryConfigured: config.cloudinary.enabled,
  maxFileSizeMb: config.uploads.maxFileSizeMb,
  maxFiles: config.uploads.maxFiles,
  maxRequestBytes: config.uploads.maxRequestBytes,
  allowedFormats: config.uploads.allowedFormats,
});

export default { uploadImage, uploadImages, deleteImage, deleteImages, resolveLocalImagePath, storageInfo, storageMode };
