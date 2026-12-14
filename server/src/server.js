import http from 'node:http';
import app from './app.js';
import config from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { ensureAdminUser } from './utils/ensureAdmin.js';

const start = async () => {
  try {
    await connectDB();
    await ensureAdminUser();

    const server = http.createServer(app);

    server.listen(config.port, () => {
      console.log('');
      console.log('  ❤  Our Love Story API');
      console.log(`  → http://localhost:${config.port}/api/health`);
      console.log(`  → environment: ${config.nodeEnv}`);
      console.log(`  → client origin: ${config.clientUrl}`);
      console.log('');
    });

    const shutdown = async (signal) => {
      console.log(`\n[server] ${signal} received — closing gracefully...`);
      server.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
      setTimeout(() => process.exit(1), 10000).unref();
    };

    ['SIGINT', 'SIGTERM'].forEach((signal) => process.on(signal, () => shutdown(signal)));
  } catch (error) {
    console.error('[server] failed to start:', error.message);
    await disconnectDB().catch(() => {});
    process.exit(1);
  }
};

start();
