import fs from 'node:fs/promises';
import Photo from '../models/Photo.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { deleteImages, resolveLocalImagePath, uploadImages } from '../services/storageService.js';

const SORT_MAP = {
  newest: { takenAt: -1, createdAt: -1 },
  oldest: { takenAt: 1, createdAt: 1 },
  title: { title: 1 },
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** GET /api/photos */
export const listPhotos = asyncHandler(async (req, res) => {
  const { q, category, favorite, sort = 'newest', page = 1, limit = 60 } = req.query;

  const filter = {};
  if (category) filter.category = category;
  if (favorite) filter.favorite = favorite === 'true';
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ title: rx }, { description: rx }, { location: rx }];
  }

  const skip = (page - 1) * limit;
  const [photos, total] = await Promise.all([
    Photo.find(filter).sort(SORT_MAP[sort] || SORT_MAP.newest).skip(skip).limit(limit).lean(),
    Photo.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: photos,
    meta: {
      total,
      page,
      limit,
      pages: Math.max(1, Math.ceil(total / limit)),
      hasMore: skip + photos.length < total,
    },
  });
});

/** GET /api/photos/:id */
export const getPhoto = asyncHandler(async (req, res) => {
  const photo = await Photo.findById(req.params.id).lean();
  if (!photo) throw ApiError.notFound('That memory could not be found.');
  res.json({ success: true, data: photo });
});

/** POST /api/photos (multipart) */
export const createPhoto = asyncHandler(async (req, res) => {
  const files = req.files || [];
  if (!files.length) throw ApiError.badRequest('Please choose at least one photo to upload.');

  const stored = await uploadImages(files.map((file) => file.buffer));

  const photo = await Photo.create({
    ...req.body,
    images: stored,
    createdBy: req.user._id,
  });

  res.status(201).json({ success: true, message: 'A new memory has been saved.', data: photo });
});

/** PUT /api/photos/:id (multipart or JSON) */
export const updatePhoto = asyncHandler(async (req, res) => {
  const photo = await Photo.findById(req.params.id);
  if (!photo) throw ApiError.notFound('That memory could not be found.');

  const files = req.files || [];
  const replaceAll = String(req.body.replaceImages || '').toLowerCase() === 'true';

  let removeIds = [];
  if (req.body.removeImageIds) {
    try {
      const parsed = JSON.parse(req.body.removeImageIds);
      removeIds = Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      throw ApiError.badRequest('The list of images to remove is invalid.');
    }
  }

  let keptImages = photo.images.map((image) => image.toObject());
  if (removeIds.length) {
    keptImages = keptImages.filter((image) => !removeIds.includes(String(image._id)));
  }
  if (replaceAll) keptImages = [];

  const removedImages = photo.images
    .map((image) => image.toObject())
    .filter((image) => !keptImages.some((kept) => String(kept._id) === String(image._id)));

  const newImages = files.length ? await uploadImages(files.map((file) => file.buffer)) : [];
  const nextImages = [...keptImages, ...newImages];

  if (!nextImages.length) {
    await deleteImages(newImages);
    throw ApiError.badRequest('A memory needs at least one photo — upload a new one before removing the rest.');
  }

  const editable = ['title', 'description', 'category', 'takenAt', 'location', 'favorite'];
  editable.forEach((field) => {
    if (req.body[field] !== undefined) photo[field] = req.body[field];
  });
  photo.images = nextImages;

  try {
    await photo.save();
  } catch (error) {
    await deleteImages(newImages);
    throw error;
  }

  await deleteImages(removedImages);

  res.json({ success: true, message: 'Your memory has been updated.', data: photo });
});

/** DELETE /api/photos/:id */
export const deletePhoto = asyncHandler(async (req, res) => {
  const photo = await Photo.findById(req.params.id);
  if (!photo) throw ApiError.notFound('That memory could not be found.');

  await photo.deleteOne();
  await deleteImages(photo.images);

  res.json({ success: true, message: 'That memory has been removed.', data: { _id: req.params.id } });
});

/** GET /api/photos/image/:filename — public delivery of a local image file */
export const serveImage = asyncHandler(async (req, res) => {
  const filePath = resolveLocalImagePath(req.params.filename);
  if (!filePath) throw ApiError.notFound('Image not found.');

  try {
    await fs.access(filePath);
  } catch {
    throw ApiError.notFound('Image not found.');
  }

  res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
  res.sendFile(filePath);
});
