import Letter from '../models/Letter.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** GET /api/letters */
export const listLetters = asyncHandler(async (req, res) => {
  const { q } = req.query;
  const filter = {};
  if (q) {
    const rx = new RegExp(escapeRegex(String(q).slice(0, 120)), 'i');
    filter.$or = [{ title: rx }, { body: rx }, { from: rx }, { to: rx }];
  }
  const letters = await Letter.find(filter).sort({ writtenAt: -1, createdAt: -1 }).lean();
  res.json({ success: true, data: letters });
});

/** GET /api/letters/:id */
export const getLetter = asyncHandler(async (req, res) => {
  const letter = await Letter.findById(req.params.id).lean();
  if (!letter) throw ApiError.notFound('That letter could not be found.');
  res.json({ success: true, data: letter });
});

/** POST /api/letters */
export const createLetter = asyncHandler(async (req, res) => {
  const letter = await Letter.create({ ...req.body, createdBy: req.user._id });
  res.status(201).json({ success: true, message: 'Your letter is sealed with love.', data: letter });
});

/** PUT /api/letters/:id */
export const updateLetter = asyncHandler(async (req, res) => {
  const letter = await Letter.findById(req.params.id);
  if (!letter) throw ApiError.notFound('That letter could not be found.');

  Object.entries(req.body).forEach(([key, value]) => {
    if (value !== undefined) letter[key] = value;
  });
  await letter.save();

  res.json({ success: true, message: 'Your letter has been updated.', data: letter });
});

/** DELETE /api/letters/:id */
export const deleteLetter = asyncHandler(async (req, res) => {
  const letter = await Letter.findById(req.params.id);
  if (!letter) throw ApiError.notFound('That letter could not be found.');

  await letter.deleteOne();
  res.json({ success: true, message: 'That letter has been removed.', data: { _id: req.params.id } });
});
