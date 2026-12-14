/**
 * End-to-end API smoke test.
 * Run with the API running:  npm --prefix server run test:api
 * Requires ADMIN_EMAIL / ADMIN_PASSWORD from server/.env.
 */
import 'dotenv/config';
import sharp from 'sharp';

const BASE = process.env.API_URL || `http://localhost:${process.env.PORT || 5000}/api`;
const EMAIL = process.env.ADMIN_EMAIL;
const PASSWORD = process.env.ADMIN_PASSWORD;

const jar = new Map();
let passed = 0;
let failed = 0;
const failures = [];

const cookieHeader = () => [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
const csrfToken = () => jar.get('ols_csrf');

function storeCookies(response) {
  const raw = response.headers.getSetCookie?.() || [];
  for (const cookie of raw) {
    const [pair] = cookie.split(';');
    const index = pair.indexOf('=');
    const name = pair.slice(0, index).trim();
    const value = pair.slice(index + 1).trim();
    if (!value) jar.delete(name);
    else jar.set(name, value);
  }
}

async function api(path, { method = 'GET', body, headers = {}, raw = false, skipCsrf = false } = {}) {
  const finalHeaders = { ...headers };
  if (jar.size) finalHeaders.cookie = cookieHeader();
  if (!skipCsrf && !['GET', 'HEAD'].includes(method) && csrfToken()) finalHeaders['x-csrf-token'] = csrfToken();

  const response = await fetch(`${BASE}${path}`, { method, body, headers: finalHeaders });
  storeCookies(response);

  const contentType = response.headers.get('content-type') || '';
  const payload = raw ? null : contentType.includes('application/json') ? await response.json() : await response.text();
  return { status: response.status, body: payload, response };
}

function check(name, condition, extra = '') {
  if (condition) {
    passed += 1;
    console.log(`  ✓ ${name}`);
  } else {
    failed += 1;
    failures.push(name);
    console.log(`  ✗ ${name} ${extra}`);
  }
}

const sampleImage = async (color, width = 900, height = 600) =>
  sharp({ create: { width, height, channels: 3, background: color } }).png().toBuffer();

async function main() {
  console.log(`\nTesting API at ${BASE}\n`);

  const health = await api('/health');
  check('health endpoint responds', health.status === 200 && health.body.data?.status === 'ok');

  const session = await api('/auth/session');
  check('session endpoint issues CSRF cookie', session.status === 200 && Boolean(csrfToken()));
  check('guest session still carries the couple profile', session.body.data?.settings?.yourName !== undefined);

  // Public reads: the album is browsable without a session.
  const guard = await api('/photos');
  check('photos are publicly readable', guard.status === 200);

  const publicReads = await Promise.all([
    api('/timeline'),
    api('/letters'),
    api('/special-dates'),
    api('/settings'),
    api('/dashboard'),
  ]);
  check(
    'timeline, letters, dates, settings and summary are public',
    publicReads.every((result) => result.status === 200),
    `(got ${publicReads.map((result) => result.status).join(',')})`
  );

  const anonymousWrite = await api('/letters', {
    method: 'POST',
    body: JSON.stringify({ title: 'Not allowed', body: 'Anonymous write attempt.' }),
    headers: { 'content-type': 'application/json' },
  });
  check('anonymous writes are rejected', [401, 403].includes(anonymousWrite.status), `(got ${anonymousWrite.status})`);

  const noCsrf = await api('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
    headers: { 'content-type': 'application/json' },
    skipCsrf: true,
  });
  check('login without CSRF token is rejected', noCsrf.status === 403, `(got ${noCsrf.status})`);

  const badLogin = await api('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: EMAIL, password: 'definitely-wrong' }),
    headers: { 'content-type': 'application/json' },
  });
  check('wrong password is rejected', badLogin.status === 401);

  const login = await api('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
    headers: { 'content-type': 'application/json' },
  });
  check('login succeeds and sets auth cookie', login.status === 200 && jar.has('ols_token'), `(got ${login.status})`);

  const me = await api('/auth/me');
  check('me returns the user and couple profile', me.status === 200 && me.body.data?.user?.email === EMAIL);

  // ── Settings ────────────────────────────────────────────────────────────
  const settingsUpdate = await api('/settings', {
    method: 'PUT',
    body: JSON.stringify({ yourName: 'Me', partnerName: 'My Love', anniversaryDate: '2025-08-01' }),
    headers: { 'content-type': 'application/json' },
  });
  check('couple profile can be updated', settingsUpdate.status === 200 && settingsUpdate.body.data?.partnerName === 'My Love');

  // ── Photos CRUD ─────────────────────────────────────────────────────────
  const form = new FormData();
  form.append('title', 'Smoke test memory');
  form.append('description', 'Testing the memories pipeline');
  form.append('category', 'Travel');
  form.append('takenAt', '2025-09-14');
  form.append('location', 'Paris');
  form.append('images', new Blob([await sampleImage('#f8c8dc')], { type: 'image/png' }), 'one.png');
  form.append('images', new Blob([await sampleImage('#e8a1b0')], { type: 'image/png' }), 'two.png');

  const created = await api('/photos', { method: 'POST', body: form });
  const photoId = created.body?.data?._id;
  check('photo upload stores two optimized images', created.status === 201 && created.body.data.images.length === 2, `(got ${created.status})`);
  check('stored images are webp and have public ids', created.body?.data?.images?.every((i) => i.format === 'webp' && i.publicId));

  const badUpload = new FormData();
  badUpload.append('title', 'Not an image');
  badUpload.append('images', new Blob([Buffer.from('plain text, definitely not an image')], { type: 'image/png' }), 'bad.png');
  const rejected = await api('/photos', { method: 'POST', body: badUpload });
  check('non-image upload is rejected by validation', rejected.status === 400 || rejected.status === 422, `(got ${rejected.status})`);

  const filtered = await api('/photos?q=Smoke&category=Travel&sort=oldest');
  check('search + category filter finds the memory', filtered.status === 200 && filtered.body.data.length >= 1);
  check('list response includes pagination meta', typeof filtered.body.meta?.total === 'number');

  const single = await api(`/photos/${photoId}`);
  check('single photo can be read', single.status === 200 && single.body.data.title === 'Smoke test memory');

  // Public image delivery: guests load the gallery too.
  const imageUrl = single.body.data.images[0].url;
  const anonImage = await fetch(`${BASE.replace(/\/api$/, '')}${imageUrl}`);
  check('image files are publicly reachable', anonImage.status === 200, `(got ${anonImage.status})`);
  check('image response is a cacheable webp', (anonImage.headers.get('content-type') || '').includes('image/webp'));
  check('image response is publicly cacheable', (anonImage.headers.get('cache-control') || '').includes('public'));
  const authedImage = await fetch(`${BASE.replace(/\/api$/, '')}${imageUrl}`, { headers: { cookie: cookieHeader() } });
  check('authenticated image request streams bytes', authedImage.status === 200 && (await authedImage.arrayBuffer()).byteLength > 100);

  const updateForm = new FormData();
  updateForm.append('title', 'Smoke test memory (edited)');
  updateForm.append('category', 'Anniversary');
  updateForm.append('favorite', 'true');
  const updated = await api(`/photos/${photoId}`, { method: 'PUT', body: updateForm });
  check('photo fields can be updated', updated.status === 200 && updated.body.data.title === 'Smoke test memory (edited)');
  check('photo favourite flag persists', updated.body?.data?.favorite === true);

  const replaceForm = new FormData();
  replaceForm.append('replaceImages', 'true');
  replaceForm.append('images', new Blob([await sampleImage('#fff1e6')], { type: 'image/png' }), 'three.png');
  const replaced = await api(`/photos/${photoId}`, { method: 'PUT', body: replaceForm });
  check('images can be replaced', replaced.status === 200 && replaced.body.data?.images?.length === 1, `(got ${replaced.status} ${JSON.stringify(replaced.body).slice(0, 240)})`);

  // ── Timeline CRUD ───────────────────────────────────────────────────────
  const timelineForm = new FormData();
  timelineForm.append('title', 'The day we met');
  timelineForm.append('description', 'Coffee and nerves.');
  timelineForm.append('date', '2025-08-01');
  timelineForm.append('type', 'Met');
  timelineForm.append('location', 'Lisbon');
  timelineForm.append('image', new Blob([await sampleImage('#633b4a', 800, 500)], { type: 'image/png' }), 'met.png');

  const event = await api('/timeline', { method: 'POST', body: timelineForm });
  const eventId = event.body?.data?._id;
  check('timeline event is created with a photo', event.status === 201 && Boolean(event.body.data.image?.url));

  const timelineUpdate = new FormData();
  timelineUpdate.append('title', 'The day we met (and never left)');
  const eventUpdated = await api(`/timeline/${eventId}`, { method: 'PUT', body: timelineUpdate });
  check('timeline event can be updated', eventUpdated.status === 200 && eventUpdated.body.data.title.includes('never left'));

  const timelineMissing = await api('/timeline', {
    method: 'POST',
    body: JSON.stringify({ title: 'No date event' }),
    headers: { 'content-type': 'application/json' },
  });
  check('timeline event without a date is rejected', timelineMissing.status === 422, `(got ${timelineMissing.status})`);

  // ── Letters CRUD ────────────────────────────────────────────────────────
  const letter = await api('/letters', {
    method: 'POST',
    body: JSON.stringify({ title: 'For you', body: 'You make ordinary days feel like celebrations.', from: 'Me', to: 'My Love', writtenAt: '2025-12-01' }),
    headers: { 'content-type': 'application/json' },
  });
  const letterId = letter.body?.data?._id;
  check('love letter can be written', letter.status === 201 && Boolean(letterId));

  const letters = await api('/letters?q=celebrations');
  check('letters can be searched', letters.status === 200 && letters.body.data.length === 1);

  const letterUpdate = await api(`/letters/${letterId}`, {
    method: 'PUT',
    body: JSON.stringify({ title: 'For you, always' }),
    headers: { 'content-type': 'application/json' },
  });
  check('love letter can be edited', letterUpdate.status === 200 && letterUpdate.body.data.title === 'For you, always');

  // ── Special dates CRUD ──────────────────────────────────────────────────
  const specialDate = await api('/special-dates', {
    method: 'POST',
    body: JSON.stringify({ title: 'Our anniversary', date: '2025-08-01', type: 'anniversary', recurring: true, emoji: '💍' }),
    headers: { 'content-type': 'application/json' },
  });
  const specialDateId = specialDate.body?.data?._id;
  check('special date can be created', specialDate.status === 201);
  check('special date returns a next occurrence countdown', typeof specialDate.body?.data?.daysRemaining === 'number');

  const specialUpdate = await api(`/special-dates/${specialDateId}`, {
    method: 'PUT',
    body: JSON.stringify({ title: 'Our forever anniversary' }),
    headers: { 'content-type': 'application/json' },
  });
  check('special date can be updated', specialUpdate.status === 200 && specialUpdate.body.data.title === 'Our forever anniversary');

  // ── Dashboard ───────────────────────────────────────────────────────────
  const dashboard = await api('/dashboard');
  check('dashboard aggregates counts', dashboard.status === 200 && dashboard.body.data.counts.photos >= 1);
  check('dashboard reports storage mode', Boolean(dashboard.body.data.storage?.mode));

  // ── Cleanup / delete paths ──────────────────────────────────────────────
  const deletePhotoRes = await api(`/photos/${photoId}`, { method: 'DELETE' });
  check('photo can be deleted', deletePhotoRes.status === 200);
  const photoGone = await api(`/photos/${photoId}`);
  check('deleted photo is gone', photoGone.status === 404);

  const deleteImageAfter = await fetch(`${BASE.replace(/\/api$/, '')}${replaced.body.data.images[0].url}`, {
    headers: { cookie: cookieHeader() },
  });
  check('deleting a photo removes its files', deleteImageAfter.status === 404);

  check('timeline event can be deleted', (await api(`/timeline/${eventId}`, { method: 'DELETE' })).status === 200);
  check('letter can be deleted', (await api(`/letters/${letterId}`, { method: 'DELETE' })).status === 200);
  check('special date can be deleted', (await api(`/special-dates/${specialDateId}`, { method: 'DELETE' })).status === 200);

  const logout = await api('/auth/logout', { method: 'POST' });
  check('logout clears the session', logout.status === 200);
  const afterLogout = await api('/photos');
  check('public reads still work after logout', afterLogout.status === 200);
  const afterLogoutWrite = await api('/photos', { method: 'POST', body: new FormData() });
  check('writes are rejected after logout', [401, 403].includes(afterLogoutWrite.status), `(got ${afterLogoutWrite.status})`);

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed) {
    console.log('Failed checks:\n' + failures.map((name) => ` - ${name}`).join('\n'));
    process.exit(1);
  }
}

main().catch((error) => {
  console.error('\nTest run crashed:', error);
  process.exit(1);
});
