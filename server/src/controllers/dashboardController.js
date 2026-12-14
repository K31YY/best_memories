import Photo from '../models/Photo.js';
import TimelineEvent from '../models/TimelineEvent.js';
import Letter from '../models/Letter.js';
import SpecialDate from '../models/SpecialDate.js';
import asyncHandler from '../utils/asyncHandler.js';
import { storageInfo } from '../services/storageService.js';

/** GET /api/dashboard */
export const getDashboard = asyncHandler(async (_req, res) => {
  const [photos, timelineEvents, letters, specialDates, recentPhotos, recentLetters, latestEvents, upcomingDates] =
    await Promise.all([
      Photo.countDocuments({}),
      TimelineEvent.countDocuments({}),
      Letter.countDocuments({}),
      SpecialDate.countDocuments({}),
      Photo.find({}).sort({ createdAt: -1 }).limit(6).lean(),
      Letter.find({}).sort({ writtenAt: -1 }).limit(3).lean(),
      TimelineEvent.find({}).sort({ date: -1 }).limit(4).lean(),
      SpecialDate.find({}).sort({ date: 1 }).limit(4).lean(),
    ]);

  const [imageCount, storageBytes] = await Photo.aggregate([
    { $unwind: '$images' },
    { $group: { _id: null, count: { $sum: 1 }, bytes: { $sum: '$images.bytes' } } },
  ]).then((rows) => [rows[0]?.count || 0, rows[0]?.bytes || 0]);

  const favoriteCount = await Photo.countDocuments({ favorite: true });

  res.json({
    success: true,
    data: {
      counts: {
        photos,
        images: imageCount,
        favoritePhotos: favoriteCount,
        timelineEvents,
        letters,
        specialDates,
        storageBytes,
      },
      recentPhotos,
      recentLetters,
      latestEvents,
      upcomingDates,
      storage: storageInfo(),
    },
  });
});
