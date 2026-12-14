import 'dotenv/config';
import connectDB, { disconnectDB } from '../config/db.js';
import ensureAdminUser from './ensureAdmin.js';

const run = async () => {
  try {
    await connectDB();
    const user = await ensureAdminUser({ force: true });
    console.log(`[seed] admin ready: ${user?.email}`);
    await disconnectDB();
    process.exit(0);
  } catch (error) {
    console.error('[seed] failed:', error.message);
    await disconnectDB().catch(() => {});
    process.exit(1);
  }
};

run();
