// /api/dashboard — read-only summary for the home page and admin dashboard.

import { respond } from '../http.js';
import { getDB, mapLetter, mapPhoto, mapSpecialDate, mapTimelineEvent } from '../db.js';
import { storageInfo } from '../storage.js';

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
    photosCount,
    timelineCount,
    lettersCount,
    specialDatesCount,
    recentPhotos,
    recentLetters,
    latestEvents,
    upcomingDates,
    imageRows,
    favoriteCount,
  ] = await Promise.all([
    db.prepare('SELECT COUNT(*) AS count FROM photos').first(),
    db.prepare('SELECT COUNT(*) AS count FROM timeline_events').first(),
    db.prepare('SELECT COUNT(*) AS count FROM letters').first(),
    db.prepare('SELECT COUNT(*) AS count FROM special_dates').first(),
    db.prepare('SELECT * FROM photos ORDER BY created_at DESC LIMIT 6').all(),
    db.prepare('SELECT * FROM letters ORDER BY written_at DESC LIMIT 3').all(),
    db.prepare('SELECT * FROM timeline_events ORDER BY date DESC LIMIT 4').all(),
    db.prepare('SELECT * FROM special_dates ORDER BY date ASC LIMIT 4').all(),
    db.prepare('SELECT images FROM photos').all(),
    db.prepare('SELECT COUNT(*) AS count FROM photos WHERE favorite = 1').first(),
  ]);

  let imageCount = 0;
  let storageBytes = 0;
  for (const row of imageRows.results || []) {
    for (const image of parseImages(row.images)) {
      imageCount += 1;
      storageBytes += Number(image?.bytes || 0);
    }
  }

  return respond(ctx, {
    success: true,
    data: {
      counts: {
        photos: Number(photosCount?.count || 0),
        images: imageCount,
        favoritePhotos: Number(favoriteCount?.count || 0),
        timelineEvents: Number(timelineCount?.count || 0),
        letters: Number(lettersCount?.count || 0),
        specialDates: Number(specialDatesCount?.count || 0),
        storageBytes,
      },
      recentPhotos: (recentPhotos.results || []).map(mapPhoto),
      recentLetters: (recentLetters.results || []).map(mapLetter),
      latestEvents: (latestEvents.results || []).map(mapTimelineEvent),
      upcomingDates: (upcomingDates.results || []).map(mapSpecialDate),
      storage: storageInfo(ctx.env),
    },
  });
}
