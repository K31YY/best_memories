// End-to-end smoke test for the Worker API against a local `wrangler dev`.
// Usage: node worker/test/smoke.mjs [baseUrl] [email] [password]
// Defaults match .dev.vars (run with `npx wrangler dev` first).

import { deflateSync } from 'node:zlib';

const BASE = (process.argv[2] || 'http://127.0.0.1:8787').replace(/\/$/, '');
const EMAIL = process.argv[3] || process.env.ADMIN_EMAIL || 'you@example.com';
const PASSWORD = process.argv[4] || process.env.ADMIN_PASSWORD || 'choose-a-strong-password';

let failures = 0;
const check = (condition, label, extra = '') => {
  if (condition) {
    console.log(`  ok  ${label}`);
  } else {
    failures += 1;
    console.error(`FAIL  ${label}${extra ? ` — ${extra}` : ''}`);
  }
};

// --- Tiny PNG builder (valid 40x40 RGB image) ---
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

const crc32 = (bytes) => {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
};

const chunk = (type, data) => {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typeAndData));
  return Buffer.concat([length, typeAndData, crc]);
};

function makePng(width = 40, height = 40, rgb = [230, 120, 150]) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: truecolor
  const row = Buffer.alloc(1 + width * 3);
  for (let x = 0; x < width; x += 1) {
    row[1 + x * 3] = rgb[0];
    row[2 + x * 3] = rgb[1];
    row[3 + x * 3] = rgb[2];
  }
  const raw = Buffer.concat(Array.from({ length: height }, () => row));
  const idat = deflateSync(raw);
  return Buffer.concat([signature, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

const pngFile = (name, rgb) => new File([makePng(40, 40, rgb)], name, { type: 'image/png' });

// --- Cookie jar ---
const jar = new Map();

function storeCookies(response) {
  const cookies = typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [];
  for (const header of cookies) {
    const [pair] = header.split(';');
    const index = pair.indexOf('=');
    if (index === -1) continue;
    const name = pair.slice(0, index).trim();
    const value = pair.slice(index + 1).trim();
    if (value === '') jar.delete(name);
    else jar.set(name, value);
  }
}

const cookieHeader = () => [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
const csrf = () => jar.get('ols_csrf') || '';

async function call(method, path, { json, form, headers = {}, csrf: withCsrf = true, raw = false } = {}) {
  const finalHeaders = { ...headers };
  if (jar.size) finalHeaders.Cookie = cookieHeader();
  if (withCsrf && !['GET', 'HEAD', 'OPTIONS'].includes(method)) finalHeaders['x-csrf-token'] = csrf();
  let body;
  if (json !== undefined) {
    finalHeaders['Content-Type'] = 'application/json';
    body = JSON.stringify(json);
  } else if (form !== undefined) {
    body = form;
  }
  const response = await fetch(`${BASE}${path}`, { method, headers: finalHeaders, body, redirect: 'manual' });
  storeCookies(response);
  if (raw) return response;
  const text = await response.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: response.status, headers: response.headers, body: data, text };
}

console.log(`Smoke testing ${BASE}`);

// 1. Static site + health
{
  const html = await call('GET', '/', { raw: true });
  const text = await html.text();
  check(html.status === 200 && text.includes('/assets/'), 'GET / serves built SPA', `status=${html.status}`);
  const spa = await call('GET', '/memories', { raw: true });
  const spaText = await spa.text();
  check(spa.status === 200 && spaText.includes('<div id="root">'), 'SPA fallback for /memories', `status=${spa.status}`);
  const health = await call('GET', '/api/health');
  check(health.status === 200 && ['r2', 'kv'].includes(health.body?.data?.storage?.mode), 'GET /api/health reports r2/kv storage', JSON.stringify(health.body));
  const missing = await call('GET', '/api/nope');
  check(missing.status === 404 && missing.body?.success === false, 'unknown API route returns JSON 404');
}

// 2. Session + CSRF + login
{
  const session = await call('GET', '/api/auth/session');
  check(session.status === 200 && session.body?.data?.authenticated === false, 'initial session is anonymous');
  check(Boolean(csrf()), 'session issued csrf cookie');

  const noCsrf = await call('POST', '/api/auth/login', { json: { email: EMAIL, password: PASSWORD }, csrf: false });
  check(noCsrf.status === 403, 'login without CSRF header is rejected', `status=${noCsrf.status}`);

  const bad = await call('POST', '/api/auth/login', { json: { email: EMAIL, password: 'wrong-password' } });
  check(bad.status === 401, 'wrong password returns 401', `status=${bad.status}`);

  const login = await call('POST', '/api/auth/login', { json: { email: EMAIL, password: PASSWORD } });
  check(login.status === 200 && login.body?.data?.user?.email === EMAIL, 'login succeeds', JSON.stringify(login.body));
  check(jar.has('ols_token'), 'auth cookie set');

  const me = await call('GET', '/api/auth/me');
  check(me.status === 200 && me.body?.data?.user?.email === EMAIL, 'GET /api/auth/me is authenticated');
}

// 3. Photos CRUD + images
let photoId;
{
  const form = new FormData();
  form.append('title', 'Smoke test memory');
  form.append('description', 'Created by worker smoke test.');
  form.append('category', 'Daily Memories');
  form.append('takenAt', '2026-12-01');
  form.append('location', 'Local');
  form.append('favorite', 'true');
  form.append('images', pngFile('main.png', [230, 120, 150]));
  form.append('thumbs', pngFile('thumb.png', [120, 150, 230]));
  const created = await call('POST', '/api/photos', { form });
  check(created.status === 201, 'POST /api/photos creates memory', JSON.stringify(created.body));
  const photo = created.body?.data;
  photoId = photo?._id;
  const image = photo?.images?.[0];
  check(Boolean(photoId && image?.url?.startsWith('/api/photos/image/')), 'photo has image URL');
  check(['r2', 'kv'].includes(image?.provider) && image?.thumbUrl?.includes('-thumb.'), 'photo stored on r2/kv with thumbnail', JSON.stringify(image));

  if (image?.url) {
    const served = await call('GET', image.url, { csrf: false });
    check(served.status === 200 && served.headers.get('content-type') === 'image/png', 'served main image', `status=${served.status}`);
    check((served.headers.get('cache-control') || '').includes('immutable'), 'image cached immutably');
    if (image.thumbUrl) {
      const thumb = await call('GET', image.thumbUrl, { csrf: false });
      check(thumb.status === 200, 'served thumbnail', `status=${thumb.status}`);
    }
  }

  const list = await call('GET', '/api/photos?q=smoke');
  check(list.status === 200 && list.body?.data?.some((p) => p._id === photoId), 'GET /api/photos lists memory');
  check(list.body?.meta?.total >= 1, 'photo list meta has total');

  // Replace all images: old files should disappear from R2.
  const replaceForm = new FormData();
  replaceForm.append('title', 'Smoke test memory (edited)');
  replaceForm.append('replaceImages', 'true');
  replaceForm.append('images', pngFile('new.png', [10, 200, 30]));
  replaceForm.append('thumbs', pngFile('new-thumb.png', [10, 100, 30]));
  const updated = await call('PUT', `/api/photos/${photoId}`, { form: replaceForm });
  check(updated.status === 200 && updated.body?.data?.title === 'Smoke test memory (edited)', 'PUT /api/photos updates fields', JSON.stringify(updated.body));
  const oldImage = await call('GET', image.url, { csrf: false });
  check(oldImage.status === 404, 'replaced image is removed from R2', `status=${oldImage.status}`);

  const removingAll = new FormData();
  removingAll.append('removeImageIds', JSON.stringify(updated.body?.data?.images?.map((i) => i._id) ?? []));
  const rejected = await call('PUT', `/api/photos/${photoId}`, { form: removingAll });
  check(rejected.status === 400, 'cannot remove every photo from a memory', `status=${rejected.status}`);
}

// 4. Timeline CRUD
let eventId;
{
  const form = new FormData();
  form.append('title', 'Smoke chapter');
  form.append('description', 'Timeline test.');
  form.append('date', '2026-11-20');
  form.append('location', 'Here');
  form.append('type', 'Milestone');
  form.append('image', pngFile('chapter.png', [200, 50, 90]));
  form.append('imageThumb', pngFile('chapter-thumb.png', [200, 90, 50]));
  const created = await call('POST', '/api/timeline', { form });
  check(created.status === 201 && ['r2', 'kv'].includes(created.body?.data?.image?.provider), 'POST /api/timeline with image', JSON.stringify(created.body));
  eventId = created.body?.data?._id;
  const thumb = created.body?.data?.image?.thumbUrl;
  check(Boolean(thumb && thumb.includes('-thumb.')), 'timeline image has thumbnail', String(thumb));

  const edit = new FormData();
  edit.append('title', 'Smoke chapter edited');
  edit.append('removeImage', 'true');
  const updated = await call('PUT', `/api/timeline/${eventId}`, { form: edit });
  check(updated.status === 200 && !updated.body?.data?.image, 'PUT /api/timeline removes image', JSON.stringify(updated.body));

  const list = await call('GET', '/api/timeline?sort=latest');
  check(list.status === 200 && list.body?.data?.some((e) => e._id === eventId), 'GET /api/timeline lists chapter');
}

// 5. Letters CRUD
let letterId;
{
  const created = await call('POST', '/api/letters', {
    json: { title: 'Smoke letter', body: 'Hello from the test.', from: 'Me', to: 'You', writtenAt: '2026-12-02', isSealed: false },
  });
  check(created.status === 201 && created.body?.data?.title === 'Smoke letter', 'POST /api/letters', JSON.stringify(created.body));
  letterId = created.body?.data?._id;
  const found = await call('GET', '/api/letters?q=smoke');
  check(found.status === 200 && found.body?.data?.some((l) => l._id === letterId), 'GET /api/letters?q= search');
  const updated = await call('PUT', `/api/letters/${letterId}`, { json: { title: 'Smoke letter edited', isSealed: true } });
  check(updated.status === 200 && updated.body?.data?.isSealed === true, 'PUT /api/letters', JSON.stringify(updated.body));
}

// 6. Special dates CRUD
let dateId;
{
  const created = await call('POST', '/api/special-dates', {
    json: { title: 'Smoke date', date: '2025-08-01', type: 'anniversary', recurring: true },
  });
  check(created.status === 201 && created.body?.data?.nextOccurrence, 'POST /api/special-dates decorates next occurrence', JSON.stringify(created.body));
  dateId = created.body?.data?._id;
  const list = await call('GET', '/api/special-dates');
  check(list.status === 200 && list.body?.data?.some((d) => d._id === dateId), 'GET /api/special-dates');
  const updated = await call('PUT', `/api/special-dates/${dateId}`, { json: { title: 'Smoke date edited' } });
  check(updated.status === 200 && updated.body?.data?.title === 'Smoke date edited', 'PUT /api/special-dates');
}

// 7. Settings (hero image + remove)
{
  const before = await call('GET', '/api/settings');
  const original = before.body?.data;
  check(before.status === 200 && typeof original?.yourName === 'string', 'GET /api/settings');

  const form = new FormData();
  form.append('tagline', 'Smoke test tagline.');
  form.append('image', pngFile('hero.png', [240, 180, 200]));
  form.append('imageThumb', pngFile('hero-thumb.png', [200, 180, 240]));
  const updated = await call('PUT', '/api/settings', { form });
  check(updated.status === 200 && ['r2', 'kv'].includes(updated.body?.data?.heroImage?.provider), 'PUT /api/settings with hero photo', JSON.stringify(updated.body));
  const heroUrl = updated.body?.data?.heroImage?.url;

  const restore = new FormData();
  restore.append('tagline', original?.tagline ?? '');
  restore.append('removeHeroImage', 'true');
  const restored = await call('PUT', '/api/settings', { form: restore });
  check(restored.status === 200 && !restored.body?.data?.heroImage, 'PUT /api/settings removes hero photo', JSON.stringify(restored.body));
  if (heroUrl) {
    const gone = await call('GET', heroUrl, { csrf: false });
    check(gone.status === 404, 'removed hero photo deleted from R2', `status=${gone.status}`);
  }
}

// 8. Dashboard
{
  const dashboard = await call('GET', '/api/dashboard');
  check(
    dashboard.status === 200 &&
      ['r2', 'kv'].includes(dashboard.body?.data?.storage?.mode) &&
      dashboard.body?.data?.counts?.photos >= 1 &&
      dashboard.body?.data?.counts?.storageBytes > 0,
    'GET /api/dashboard',
    JSON.stringify(dashboard.body?.data?.counts)
  );
}

// 9. Cleanup created records
{
  const delPhoto = await call('DELETE', `/api/photos/${photoId}`);
  check(delPhoto.status === 200, 'DELETE /api/photos');
  const gone = await call('GET', `/api/photos/${photoId}`);
  check(gone.status === 404, 'deleted photo is gone');
  check((await call('DELETE', `/api/timeline/${eventId}`)).status === 200, 'DELETE /api/timeline');
  check((await call('DELETE', `/api/letters/${letterId}`)).status === 200, 'DELETE /api/letters');
  check((await call('DELETE', `/api/special-dates/${dateId}`)).status === 200, 'DELETE /api/special-dates');
}

// 10. Logout
{
  const logout = await call('POST', '/api/auth/logout');
  check(logout.status === 200, 'POST /api/auth/logout');
  const me = await call('GET', '/api/auth/me');
  check(me.status === 401, 'after logout /api/auth/me is 401', `status=${me.status}`);
}

if (failures) {
  console.error(`\n${failures} check(s) failed.`);
  process.exit(1);
}
console.log('\nAll smoke checks passed.');
