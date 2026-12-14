import app from './app.js';
import { connectDB } from './config/db.js';
import { ensureAdminUser } from './utils/ensureAdmin.js';

let readyPromise = null;

/**
 * One-time boot work for a serverless host: connect to MongoDB and make sure the
 * administrator exists. Memoised so a warm function instance pays for it once.
 */
export function ensureReady() {
  if (!readyPromise) {
    readyPromise = (async () => {
      await connectDB();
      await ensureAdminUser();
    })().catch((error) => {
      readyPromise = null;
      throw error;
    });
  }
  return readyPromise;
}

/**
 * Handler for hosts that invoke Express as a function (Vercel's `api/` folder)
 * instead of a long-running process. `server.js` stays the entry for Node hosts.
 */
export default async function handler(req, res) {
  try {
    await ensureReady();
  } catch (error) {
    console.error('[serverless] boot failed:', error.message);
    res.statusCode = 503;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        success: false,
        message: `The API could not start: ${error.message}`,
      })
    );
    return;
  }

  return app(req, res);
}
