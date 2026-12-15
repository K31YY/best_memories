const ACCEPTED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

const MAX_DIMENSION = 1800;
const QUALITY = 0.82;
const THUMB_DIMENSION = 800;
const THUMB_QUALITY = 0.72;

export interface PreparedImage {
  main: File;
  thumb: File | null;
}

const isAccepted = (file: File) => ACCEPTED_TYPES.includes(file.type);

async function encodeWebp(
  bitmap: ImageBitmap,
  maxDimension: number,
  quality: number,
  name: string,
  lastModified: number
): Promise<File | null> {
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext('2d');
  if (!context) return null;

  context.drawImage(bitmap, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
  if (!blob) return null;

  return new File([blob], `${name}.webp`, { type: 'image/webp', lastModified });
}

/**
 * Prepares a photo in the browser before upload: a WebP main image (capped at
 * 1800px) plus a smaller 800px thumbnail for grid views. The Worker has no
 * native image codec, so this is where compression and thumbnails happen.
 */
export async function prepareImage(file: File): Promise<PreparedImage> {
  if (!isAccepted(file)) return { main: file, thumb: null };

  try {
    const bitmap = await createImageBitmap(file);
    try {
      const name = file.name.replace(/\.[^.]+$/, '') || 'photo';
      const encodedMain = await encodeWebp(bitmap, MAX_DIMENSION, QUALITY, name, file.lastModified);
      const main = encodedMain && encodedMain.size < file.size ? encodedMain : file;

      const encodedThumb = await encodeWebp(
        bitmap,
        THUMB_DIMENSION,
        THUMB_QUALITY,
        `${name}-thumb`,
        file.lastModified
      );
      const thumb = encodedThumb && encodedThumb.size < main.size ? encodedThumb : null;

      return { main, thumb };
    } finally {
      bitmap.close();
    }
  } catch {
    // Unsupported decoder (rare formats) — let the server decide.
    return { main: file, thumb: null };
  }
}

/** Kept for callers that only need the compressed main file. */
export async function compressImage(file: File): Promise<File> {
  const { main } = await prepareImage(file);
  return main;
}

export default prepareImage;
