// Vercel function entry: every /api/* request lands here (see vercel.json) and is
// handled by the same Express app that `npm start` uses on a Node host.
export { default } from '../server/src/serverless.js';
