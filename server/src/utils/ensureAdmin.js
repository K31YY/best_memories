import mongoose from 'mongoose';
import User from '../models/User.js';
import Settings from '../models/Settings.js';
import config from '../config/env.js';

/**
 * Creates the very first admin account from environment variables when the
 * database has no users yet, and syncs the couple profile defaults.
 * Returns the created user, or null when users already exist.
 */
export async function ensureAdminUser({ force = false } = {}) {
  const existingUsers = await User.countDocuments({});

  if (existingUsers > 0 && !force) {
    await Settings.getSingleton();
    return null;
  }

  const { email, password, name, partnerName, anniversary } = config.admin;

  if (!email || !password) {
    throw new Error(
      'No administrator exists yet. Set ADMIN_EMAIL and ADMIN_PASSWORD in server/.env (or run `npm run seed:admin`).'
    );
  }
  if (password.length < 8) {
    throw new Error('ADMIN_PASSWORD must be at least 8 characters long.');
  }

  let user = await User.findOne({ email });
  if (!user) {
    user = new User({ name, email, role: 'admin', partnerName });
    user.passwordHash = await User.hashPassword(password);
    await user.save();
    console.log(`[auth] administrator created for ${email}`);
  } else {
    user.passwordHash = await User.hashPassword(password);
    user.name = name;
    await user.save();
    console.log(`[auth] administrator password refreshed for ${email}`);
  }

  const settings = await Settings.getSingleton();
  if (settings.isNew || force) {
    settings.yourName = name;
    settings.partnerName = partnerName;
  }
  if (config.admin.anniversary) {
    const parsed = new Date(config.admin.anniversary);
    if (!Number.isNaN(parsed.getTime())) settings.anniversaryDate = parsed;
  }
  settings.yourName = settings.yourName || name;
  settings.partnerName = settings.partnerName || partnerName;
  await settings.save();

  return user;
}

export default ensureAdminUser;
