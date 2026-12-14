import fs from 'node:fs/promises';
import mongoose from 'mongoose';
import config from './env.js';

let memoryServer = null;
let connectionPromise = null;

/**
 * Connects to MongoDB.
 * - Uses MONGODB_URI when provided (local mongod, Atlas, Docker...).
 * - Falls back to a persistent in-process MongoDB for local development when no
 *   URI is configured (data is kept in server/.data/mongo between restarts).
 * - Memoised, because each serverless invocation may reuse a warm process and
 *   must not open a new pool per request.
 */
export async function connectDB(retry = true) {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (!connectionPromise) {
    connectionPromise = openConnection().catch((error) => {
      connectionPromise = null;
      throw error;
    });
  }

  await connectionPromise;

  // A warm lambda can outlive its socket; retry once instead of handing back a
  // dead connection.
  if (mongoose.connection.readyState === 1 || !retry) return mongoose.connection;
  connectionPromise = null;
  return connectDB(false);
}

async function openConnection() {
  mongoose.set('strictQuery', true);

  let uri = config.mongodbUri;

  if (!uri) {
    if (config.isProd) {
      throw new Error('MONGODB_URI is required in production (Vercel: use a MongoDB Atlas connection string).');
    }
    uri = await startEmbeddedMongo();
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 15000,
    maxPoolSize: 10,
  });

  const { host, port, name } = mongoose.connection;
  console.log(`[db] connected to ${name} @ ${host}:${port}`);
  return mongoose.connection;
}

async function startEmbeddedMongo() {
  // Dev-only dependency: load it through a variable so Vercel's bundler does
  // not try to trace `mongodb-memory-server` into the production function
  // (it is omitted there with `--omit=dev`).
  const devModule = 'mongodb-memory-server';
  const { MongoMemoryServer } = await import(devModule);
  const dbPath = new URL('../../.data/mongo', import.meta.url).pathname;
  const normalized = process.platform === 'win32' ? dbPath.replace(/^\//, '') : dbPath;
  await fs.mkdir(normalized, { recursive: true });

  console.log('[db] no MONGODB_URI found — starting embedded MongoDB (dev mode)...');
  memoryServer = await MongoMemoryServer.create({
    instance: { dbPath: normalized, storageEngine: 'wiredTiger' },
  });
  const uri = memoryServer.getUri('our_love_story');
  console.log(`[db] embedded MongoDB ready at ${uri}`);
  return uri;
}

export async function disconnectDB() {
  connectionPromise = null;
  await mongoose.connection.close();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

export default connectDB;
