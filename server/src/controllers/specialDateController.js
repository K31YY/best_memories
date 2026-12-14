import SpecialDate, { SPECIAL_DATE_TYPES } from '../models/SpecialDate.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

/** Returns the next calendar occurrence of a (possibly recurring) date. */
const nextOccurrence = (date, recurring) => {
  const now = new Date();
  if (!recurring) return new Date(date);

  const next = new Date(date);
  next.setFullYear(now.getFullYear());
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);
  if (next < endOfToday) next.setFullYear(now.getFullYear() + 1);
  return next;
};

const decorate = (item) => {
  const next = nextOccurrence(item.date, item.recurring);
  const daysRemaining = Math.ceil((next.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  return { ...item, nextOccurrence: next, daysRemaining };
};

/** GET /api/special-dates */
export const listSpecialDates = asyncHandler(async (_req, res) => {
  const dates = await SpecialDate.find({}).sort({ date: 1 }).lean();
  const decorated = dates.map(decorate).sort((a, b) => a.daysRemaining - b.daysRemaining);
  res.json({ success: true, data: decorated, meta: { types: SPECIAL_DATE_TYPES } });
});

/** POST /api/special-dates */
export const createSpecialDate = asyncHandler(async (req, res) => {
  const created = await SpecialDate.create({ ...req.body, createdBy: req.user._id });
  res.status(201).json({ success: true, message: 'That special day is now on our calendar.', data: decorate(created.toJSON()) });
});

/** PUT /api/special-dates/:id */
export const updateSpecialDate = asyncHandler(async (req, res) => {
  const specialDate = await SpecialDate.findById(req.params.id);
  if (!specialDate) throw ApiError.notFound('That special day could not be found.');

  Object.entries(req.body).forEach(([key, value]) => {
    if (value !== undefined) specialDate[key] = value;
  });
  await specialDate.save();

  res.json({ success: true, message: 'That special day has been updated.', data: decorate(specialDate.toJSON()) });
});

/** DELETE /api/special-dates/:id */
export const deleteSpecialDate = asyncHandler(async (req, res) => {
  const specialDate = await SpecialDate.findById(req.params.id);
  if (!specialDate) throw ApiError.notFound('That special day could not be found.');

  await specialDate.deleteOne();
  res.json({ success: true, message: 'That special day has been removed.', data: { _id: req.params.id } });
});
