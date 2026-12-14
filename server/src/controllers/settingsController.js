import Settings from '../models/Settings.js';
import asyncHandler from '../utils/asyncHandler.js';
import { deleteImage, uploadImage } from '../services/storageService.js';

/** GET /api/settings */
export const getSettings = asyncHandler(async (_req, res) => {
  const settings = await Settings.getSingleton();
  res.json({ success: true, data: settings });
});

/** PUT /api/settings (multipart, optional `image` for the hero photo) */
export const updateSettings = asyncHandler(async (req, res) => {
  const settings = await Settings.getSingleton();
  const { removeHeroImage, ...fields } = req.body;

  ['yourName', 'partnerName', 'anniversaryDate', 'tagline'].forEach((field) => {
    if (fields[field] !== undefined) settings[field] = fields[field];
  });

  const previous = settings.heroImage?.publicId ? settings.heroImage.toObject() : null;
  const newImage = req.file ? await uploadImage(req.file.buffer) : null;

  if (newImage) settings.heroImage = newImage;
  else if (removeHeroImage === true) settings.heroImage = undefined;

  await settings.save();

  if (previous && (newImage || removeHeroImage === true)) {
    await deleteImage(previous.publicId, previous.provider);
  }

  res.json({ success: true, message: 'Your couple profile has been updated.', data: settings });
});
