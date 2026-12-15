// /api/dashboard — read-only summary for the home page and admin dashboard.

import { respond } from '../http.js';
import { getDB, mapLetter, mapPhoto, mapSpecialDate, mapTimelineEvent } from '../db.js';
import { storageInfo } from '../storage.js';
import { decorate } from './specialDates.js';

const parseImages = (value) => {
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

/** GET /api/dashboard */
export async function getDashboard(ctx) {
  const db = getDB(ctx.env);
  const [
    countsRow,
    recentPhotos,
    recentLetters,
    latestEvents,
    specialDateRows,
    imageRows,
  ] = await Promise.all([
    db
      .prepare(
        `SELECT
           (SELECT COUNT(*) FROM photos) AS photos,
           (SELECT COUNT(*) FROM timeline_events) AS timeline_events,
           (SELECT COUNT(*) FROM letters) AS letters,
           (SELECT COUNT(*) FROM special_dates) AS special_dates,
           (SELECT COUNT(*) FROM photos WHERE favorite = 1) AS favorite_photos`
      )
      .first(),
    db.prepare('SELECT * FROM photos ORDER BY created_at DESC LIMIT 8').all(),
    db.prepare('SELECT * FROM letters ORDER BY written_at DESC LIMIT 3').all(),
    db.prepare('SELECT * FROM timeline_events ORDER BY date DESC LIMIT 4').all(),
    db.prepare('SELECT * FROM special_dates ORDER BY date ASC').all(),
    db.prepare('SELECT images FROM photos').all(),
  ]);

  let imageCount = 0;
  let storageBytes = 0;
  for (const row of imageRows.results || []) {
    for (const image of parseImages(row.images)) {
      imageCount += 1;
      storageBytes += Number(image?.bytes || 0);
    }
  }

  const upcomingDates = (specialDateRows.results || [])
    .map((row) => decorate(mapSpecialDate(row)))
    .sort((a, b) => a.daysRemaining - b.daysRemaining)
    .slice(0, 4);

  return respond(ctx, {
    success: true,
    data: {
      counts: {
        photos: Number(countsRow?.photos || 0),
        images: imageCount,
        favoritePhotos: Number(countsRow?.favorite_photos || 0),
        timelineEvents: Number(countsRow?.timeline_events || 0),
        letters: Number(countsRow?.letters || 0),
        specialDates: Number(countsRow?.special_dates || 0),
        storageBytes,
      },
      recentPhotos: (recentPhotos.results || []).map(mapPhoto),
      recentLetters: (recentLetters.results || []).map(mapLetter),
      latestEvents: (latestEvents.results || []).map(mapTimelineEvent),
      upcomingDates,
      storage: storageInfo(ctx.env),
    },
  });
}
