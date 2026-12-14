// Root postinstall: installs both sub-packages for local development.
// Cloudflare Workers Builds (WORKERS_CI=1) only needs the client; Vercel installs
// server production deps itself via vercel.json's installCommand. Both skip
// server/ here because it pulls in the heavy dev-only MongoDB binary.
import { spawnSync } from 'node:child_process';

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const run = (args) => {
  const result = spawnSync(npm, args, { stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
};

if (!process.env.WORKERS_CI && !process.env.VERCEL) run(['--prefix', 'server', 'install']);
run(['--prefix', 'client', 'install']);
