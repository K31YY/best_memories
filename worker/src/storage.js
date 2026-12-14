// Image storage on Cloudflare R2 plus lightweight image inspection (format and
// dimensions read straight from file headers, replacing Sharp on Workers).
// Photos are re-encoded to WebP in the browser before upload so the Worker
// never needs a native image codec.

import { ApiError, getConfig } from './http.js';

export const IMAGE_URL_PREFIX = '/api/photos/image/';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const FORMAT_MIME = { webp: 'image/webp', jpeg: 'image/jpeg', png: 'image/png' };
const FORMAT_EXT = { webp: 'webp', jpeg: 'jpg', png: 'png' };
const FILENAME_RE = /^[a-zA-Z0-9_-]+\.(webp|jpg|jpeg|png)$/i;

const readU16BE = (bytes, offset) => (bytes[offset] << 8) | bytes[offset + 1];
const readU32BE = (bytes, offset) =>
  ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0;
const readU16LE = (bytes, offset) => bytes[offset] | (bytes[offset + 1] << 8);
const readU32LE = (bytes, offset) =>
  (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0;

function inspectPng(bytes) {
  if (bytes.length < 24) return null;
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < signature.length; i += 1) if (bytes[i] !== signature[i]) return null;
  return { format: 'png', ext: 'png', mime: FORMAT_MIME.png, width: readU32BE(bytes, 16), height: readU32BE(bytes, 20) };
}

function inspectJpeg(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 3 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    // Skip fill bytes.
    while (offset < bytes.length && bytes[offset] === 0xff) offset += 1;
    if (offset >= bytes.length) break;
    const marker = bytes[offset];
    offset += 1;
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > bytes.length) break;
    const length = readU16BE(bytes, offset);
    if (length < 2 || offset + length > bytes.length) break;
    const isSof = (marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) || (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf);
    if (isSof && offset + 7 <= bytes.length) {
      const height = readU16BE(bytes, offset + 3);
      const width = readU16BE(bytes, offset + 5);
      return { format: 'jpeg', ext: 'jpg', mime: FORMAT_MIME.jpeg, width, height };
    }
    offset += length;
  }
  // Valid JPEG signature even if the frame header could not be located.
  return { format: 'jpeg', ext: 'jpg', mime: FORMAT_MIME.jpeg, width: undefined, height: undefined };
}

function inspectWebp(bytes) {
  if (bytes.length < 16) return null;
  const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  const webp = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  if (riff !== 'RIFF' || webp !== 'WEBP') return null;
  const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
  let width;
  let height;

  if (chunk === 'VP8 ' && bytes.length >= 30) {
    if (bytes[23] !== 0x9d || bytes[24] !== 0x01 || bytes[25] !== 0x2a) {
      return { format: 'webp', ext: 'webp', mime: FORMAT_MIME.webp, width: undefined, height: undefined };
    }
    width = readU16LE(bytes, 26) & 0x3fff;
    height = readU16LE(bytes, 28) & 0x3fff;
  } else if (chunk === 'VP8L' && bytes.length >= 25) {
    if (bytes[20] !== 0x2f) {
      return { format: 'webp', ext: 'webp', mime: FORMAT_MIME.webp, width: undefined, height: undefined };
    }
    const bits = readU32LE(bytes, 21);
    width = (bits & 0x3fff) + 1;
    height = ((bits >> 14) & 0x3fff) + 1;
  } else if (chunk === 'VP8X' && bytes.length >= 30) {
    width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
    height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
  }

  return { format: 'webp', ext: 'webp', mime: FORMAT_MIME.webp, width, height };
}

/** Detects the real image format from magic bytes; null when it is not an allowed image. */
export function inspectImage(bytes) {
  if (!bytes || bytes.length < 12) return null;
  return inspectPng(bytes) || inspectJpeg(bytes) || inspectWebp(bytes);
}

export function storageInfo(env) {
  const config = getConfig(env);
  return {
    mode: 'r2',
    writable: Boolean(env.IMAGES),
    cloudinaryConfigured: false,
    maxFileSizeMb: config.uploads.maxFileSizeMb,
    maxFiles: config.uploads.maxFiles,
    maxRequestBytes: config.uploads.maxRequestBytes,
    allowedFormats: config.uploads.allowedFormats,
  };
}

function assertStorageReady(ctx) {
  if (!ctx.env.IMAGES) {
    throw ApiError.unavailable('Image storage is not configured for this host (missing R2 binding "IMAGES").');
  }
}

async function readUploadBytes(file, config) {
  const declared = String(file.type || '').toLowerCase();
  if (declared && !ALLOWED_MIME.has(declared)) {
    throw ApiError.badRequest('Only JPG, PNG and WebP images are allowed.');
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!bytes.length) throw ApiError.badRequest('The uploaded file is empty.');
  if (bytes.length > config.uploads.maxFileSizeMb * 1024 * 1024) {
    throw ApiError.tooLarge(`Each image must be smaller than ${config.uploads.maxFileSizeMb}MB.`);
  }
  return bytes;
}

/** Validates one uploaded file pair and stores it in R2, returning stored-image metadata. */
export async function storeImage(ctx, file, thumbFile = null) {
  assertStorageReady(ctx);
  const config = getConfig(ctx.env);
  const mainBytes = await readUploadBytes(file, config);
  const meta = inspectImage(mainBytes);
  if (!meta) throw ApiError.badRequest('That file does not look like a valid image.');
  if ((meta.width && meta.width < 20) || (meta.height && meta.height < 20)) {
    throw ApiError.badRequest('That image is too small to keep as a memory.');
  }

  const id = crypto.randomUUID();
  const mainKey = `${id}.${meta.ext}`;
  let thumbBytes = null;
  let thumbKey = null;

  if (thumbFile) {
    try {
      const candidate = new Uint8Array(await thumbFile.arrayBuffer());
      const maxBytes = config.uploads.maxFileSizeMb * 1024 * 1024;
      if (candidate.length && candidate.length <= maxBytes) {
        const thumbMeta = inspectImage(candidate);
        if (thumbMeta) {
          thumbBytes = candidate;
          thumbKey = `${id}-thumb.${thumbMeta.ext}`;
        }
      }
    } catch {
      // Thumbnails are optional; fall back to serving the main image.
    }
  }

  try {
    await ctx.env.IMAGES.put(mainKey, mainBytes, { httpMetadata: { contentType: meta.mime } });
    if (thumbBytes && thumbKey) {
      await ctx.env.IMAGES.put(thumbKey, thumbBytes, { httpMetadata: { contentType: FORMAT_MIME[inspectImage(thumbBytes)?.format] || meta.mime } });
    }
  } catch (error) {
    await Promise.allSettled([ctx.env.IMAGES.delete(mainKey), thumbKey ? ctx.env.IMAGES.delete(thumbKey) : null]);
    console.error('[storage] R2 upload failed:', error?.message || error);
    throw ApiError.internal('Could not save the image right now. Please try again.');
  }

  return {
    _id: crypto.randomUUID(),
    url: `${IMAGE_URL_PREFIX}${mainKey}`,
    thumbUrl: `${IMAGE_URL_PREFIX}${thumbKey || mainKey}`,
    publicId: id,
    width: meta.width,
    height: meta.height,
    format: meta.format,
    bytes: mainBytes.length + (thumbBytes ? thumbBytes.length : 0),
    provider: 'r2',
  };
}

/** Stores many images, cleaning up already-stored ones if any file fails. */
export async function uploadImages(ctx, uploads) {
  if (!uploads.length) throw ApiError.badRequest('Please choose at least one image.');
  const stored = [];
  try {
    for (const upload of uploads) {
      stored.push(await storeImage(ctx, upload.file, upload.thumb));
    }
    return stored;
  } catch (error) {
    await Promise.allSettled(stored.map((image) => deleteImage(ctx, image)));
    throw error;
  }
}

/** Removes cached copies of the given image paths from this PoP's cache. */
async function purgeImageCache(ctx, paths = []) {
  if (typeof caches === 'undefined' || !caches.default) return;
  for (const path of paths) {
    if (!path) continue;
    try {
      const key = new Request(new URL(path, ctx.url.origin).toString(), { method: 'GET' });
      await caches.default.delete(key);
    } catch {
      // Cache API unavailable or entry not cached; nothing to do.
    }
  }
}

/** Best-effort removal of an image (main + thumbnail) from R2. */
export async function deleteImage(ctx, image) {
  const publicId = image?.publicId;
  if (!publicId || image?.provider !== 'r2' || !ctx.env.IMAGES) return;
  try {
    const listed = await ctx.env.IMAGES.list({ prefix: String(publicId) });
    const keys = (listed.objects || []).map((object) => object.key).filter(Boolean);
    if (keys.length) await ctx.env.IMAGES.delete(keys);
  } catch (error) {
    console.warn(`[storage] could not delete ${publicId}: ${error?.message || error}`);
  }
  await purgeImageCache(ctx, [image.url, image.thumbUrl]);
}

export async function deleteImages(ctx, images = []) {
  await Promise.allSettled(images.map((image) => deleteImage(ctx, image)));
}

/** Streams a stored image from R2 with long-lived immutable caching. */
export async function serveImage(ctx, filename) {
  if (!FILENAME_RE.test(String(filename || ''))) throw ApiError.notFound('Image not found.');
  if (!ctx.env.IMAGES) throw ApiError.unavailable('Image storage is not configured for this host.');

  const cacheKey = new Request(new URL(`${IMAGE_URL_PREFIX}${filename}`, ctx.url.origin).toString(), { method: 'GET' });
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  if (cache) {
    try {
      const cached = await cache.match(cacheKey);
      if (cached) return cached;
    } catch {
      // Cache API unavailable in this runtime; fall through to R2.
    }
  }

  const object = await ctx.env.IMAGES.get(filename);
  if (!object) throw ApiError.notFound('Image not found.');

  const response = new Response(object.body, {
    headers: {
      'Content-Type': object.httpMetadata?.contentType || contentTypeFor(filename),
      'Cache-Control': 'public, max-age=604800, immutable',
      'Cross-Origin-Resource-Policy': 'same-site',
      'X-Content-Type-Options': 'nosniff',
      ETag: object.httpEtag || object.etag || undefined,
    },
  });

  if (cache) {
    try {
      const put = cache.put(cacheKey, response.clone());
      if (ctx.executionCtx?.waitUntil) ctx.executionCtx.waitUntil(put);
      else await put;
    } catch {
      // Ignore cache write failures.
    }
  }

  return response;
}

function contentTypeFor(filename) {
  const ext = String(filename).split('.').pop().toLowerCase();
  if (ext === 'png') return 'image/png';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  return 'image/webp';
}
