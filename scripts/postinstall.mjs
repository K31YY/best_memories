// Root postinstall: installs both sub-packages for local development.
// Cloudflare Workers Builds sets WORKERS_CI=1 and only needs the client (the
// server/ folder is for local/Vercel use and pulls in a heavy MongoDB binary).
import { spawnSync } from 'node:child_process';

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const run = (args) => {
  const result = spawnSync(npm, args, { stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
};

if (!process.env.WORKERS_CI) run(['--prefix', 'server', 'install']);
run(['--prefix', 'client', 'install']);
