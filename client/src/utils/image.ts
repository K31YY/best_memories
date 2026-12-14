const ACCEPTED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

/** Files already this small are uploaded untouched. */
const SKIP_BELOW_BYTES = 400 * 1024;
const MAX_DIMENSION = 2000;
const QUALITY = 0.86;

const isAccepted = (file: File) => ACCEPTED_TYPES.includes(file.type);

/**
 * Shrinks a photo in the browser before it is uploaded: hosted APIs sit behind
 * request-body limits, and a phone camera file easily exceeds them. The server
 * still re-encodes what it receives, so this only saves transfer bytes.
 */
export async function compressImage(file: File, { maxDimension = MAX_DIMENSION, quality = QUALITY } = {}): Promise<File> {
  if (!isAccepted(file) || file.size <= SKIP_BELOW_BYTES) return file;

  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext('2d');
    if (!context) return file;

    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
    if (!blob || blob.size >= file.size) return file;

    const name = file.name.replace(/\.[^.]+$/, '') || 'photo';
    return new File([blob], `${name}.webp`, { type: 'image/webp', lastModified: file.lastModified });
  } catch {
    // Unsupported decoder (rare formats) — let the server decide.
    return file;
  }
}

export default compressImage;
