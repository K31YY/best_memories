import TimelineEvent from '../models/TimelineEvent.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { deleteImage, uploadImage } from '../services/storageService.js';

/** GET /api/timeline */
export const listEvents = asyncHandler(async (req, res) => {
  const order = req.query.sort === 'latest' ? -1 : 1;
  const events = await TimelineEvent.find({}).sort({ date: order }).lean();
  res.json({ success: true, data: events });
});

/** POST /api/timeline (multipart, optional `image`) */
export const createEvent = asyncHandler(async (req, res) => {
  const image = req.file ? await uploadImage(req.file.buffer) : undefined;

  try {
    const event = await TimelineEvent.create({
      ...req.body,
      ...(image ? { image } : {}),
      createdBy: req.user._id,
    });
    res.status(201).json({ success: true, message: 'Your story just got a new chapter.', data: event });
  } catch (error) {
    if (image) await deleteImage(image.publicId, image.provider);
    throw error;
  }
});

/** PUT /api/timeline/:id */
export const updateEvent = asyncHandler(async (req, res) => {
  const event = await TimelineEvent.findById(req.params.id);
  if (!event) throw ApiError.notFound('That timeline moment could not be found.');

  const { removeImage, ...fields } = req.body;
  Object.entries(fields).forEach(([key, value]) => {
    if (value !== undefined) event[key] = value;
  });

  const previousImage = event.image?.publicId ? event.image.toObject() : null;
  const newImage = req.file ? await uploadImage(req.file.buffer) : null;

  if (newImage) event.image = newImage;
  else if (removeImage === true) event.image = undefined;

  try {
    await event.save();
  } catch (error) {
    if (newImage) await deleteImage(newImage.publicId, newImage.provider);
    throw error;
  }

  if (previousImage && (newImage || removeImage === true)) {
    await deleteImage(previousImage.publicId, previousImage.provider);
  }

  res.json({ success: true, message: 'That chapter has been updated.', data: event });
});

/** DELETE /api/timeline/:id */
export const deleteEvent = asyncHandler(async (req, res) => {
  const event = await TimelineEvent.findById(req.params.id);
  if (!event) throw ApiError.notFound('That timeline moment could not be found.');

  await event.deleteOne();
  if (event.image?.publicId) await deleteImage(event.image.publicId, event.image.provider);

  res.json({ success: true, message: 'That chapter has been removed.', data: { _id: req.params.id } });
});
