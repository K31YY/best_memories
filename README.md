# Our Love Story ❤️

A full-stack romantic memory website for two people — photographs, a relationship timeline,
handwritten-style love letters and live countdowns to the dates that matter.

**Everyone can read it. Only the owner can change it.** Visitors browse photos, chapters, letters
and countdowns with no account at all; signing in unlocks every add / edit / delete control.

Anniversary: **1 August 2025** · Themes: **day · dark · night** · Access: **public read, owner write**

---

## What is inside

| Area | Highlights |
| --- | --- |
| **Home** | Animated hero with the couple's names, the configured headline, floating hearts, a live relationship counter (years · months · days · hours · minutes · seconds), scroll cue, recent memories, story/letter teasers, countdown strip |
| **Memories** | Full photo CRUD — multi-image upload with preview, title/description/date/location/category, favourites, masonry grid, search, category filters, newest/oldest/A→Z sorting, full-screen lightbox with keyboard navigation, image replacement, deletion with storage cleanup, lazy loading |
| **Timeline** | CRUD chapters in an alternating vertical timeline with photos, types (Met, First Date, Trip, Birthday, Anniversary…) |
| **Love letters** | CRUD letters with a wax-sealed envelope opening, paper texture, handwritten typography and a typewriter reveal |
| **Special days** | Anniversary hero countdown plus custom dates (anniversary / birthday / milestone / custom) with live per-second countdowns |
| **Dashboard** | Totals for photos, files, favourites, chapters, letters and special days; recent uploads; management tabs; couple profile (names, headline, anniversary, hero photo); account and password settings |
| **Security** | httpOnly JWT cookie, double-submit CSRF protection, bcrypt hashing, read-only public APIs, owner-only writes on every mutating route, no public registration, rate limiting, Helmet, input validation |
| **Themes** | Three palettes — day (pastel pink & cream), dark (warm plum night) and night (midnight hush) — switchable from the navbar, remembered per browser, seeded from the OS preference on a first visit |
| **Motion** | Framer Motion everywhere — floating hearts, page transitions, scroll reveals, hover zooms, modal/lightbox springs, heart loader, envelope opening — all respecting `prefers-reduced-motion` |

---

## Tech stack

**Frontend** — React 18 · TypeScript · Vite 6 · Tailwind CSS 3.4 · Framer Motion · React Router 6 · Axios · Lucide React

**Backend** — Node.js · Express 4 (MVC) · MongoDB + Mongoose 8 · JWT · bcryptjs · Multer · Sharp · Zod · Helmet · express-rate-limit · Cloudinary (optional)

---

## Project structure

```
web/
├─ client/                    # React application
│  └─ src/
│     ├─ components/          # Navbar, Footer, PhotoCard, ImageLightbox, form modals, loaders…
│     ├─ pages/               # Home, Login, Memories, Timeline, LoveLetters, SpecialDays, Dashboard, NotFound
│     ├─ layouts/             # SiteLayout (navbar + footer + page transitions)
│     ├─ context/             # AuthContext, ToastContext
│     ├─ hooks/               # useElapsed / useCountdown
│     ├─ services/            # api (axios + CSRF), authService, contentService
│     ├─ utils/               # date helpers
│     └─ types.ts
└─ server/                    # Express REST API
   ├─ src/
   │  ├─ config/              # env.js, db.js
   │  ├─ controllers/         # auth, photo, timeline, letter, specialDate, settings, dashboard
   │  ├─ models/              # User, Photo, TimelineEvent, Letter, SpecialDate, Settings
   │  ├─ routes/
   │  ├─ middleware/          # auth, csrf, upload (multer), validate (zod), error
   │  ├─ services/            # storageService (Cloudinary or protected local disk)
   │  ├─ validators/
   │  ├─ utils/
   │  ├─ app.js               # express app
   │  └─ server.js            # bootstrap: DB + admin + listen
   ├─ test/api.smoke.js       # 44-check end-to-end API suite
   └─ .env.example
```

---

## Run it locally

### 1. Prerequisites

- **Node.js 20+** (developed on Node 26) and npm
- _Optional:_ a MongoDB URI (Atlas or local) — development works without one (see below)
- _Optional:_ Cloudinary credentials for cloud image storage

> On Windows PowerShell, if `npm` is blocked by the execution policy, use `npm.cmd` instead.

### 2. Install dependencies

```bash
# from the project root — installs root, server and client packages
npm install
```

(The root `postinstall` hook runs `npm --prefix server install` and `npm --prefix client install`
for you. If you ever skip it, run `npm run install:all`.)

### 3. Configure the environment

```bash
cp server/.env.example server/.env      # Windows: copy server\.env.example server\.env
```

Edit `server/.env`:

```ini
PORT=5000
CLIENT_URL=http://localhost:5173

# Leave empty in development to use the embedded, persisted MongoDB.
MONGODB_URI=

# Generate one: node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
JWT_SECRET=replace-with-a-long-random-string

ADMIN_NAME=Me
ADMIN_EMAIL=you@example.com
ADMIN_PASSWORD=choose-a-strong-password
PARTNER_NAME=My Love
ANNIVERSARY_DATE=2025-08-01

# Optional — without these, uploads are stored on local disk and served by the API
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

The **first administrator** is created automatically on the first server boot when the database has
no users, using `ADMIN_EMAIL` / `ADMIN_PASSWORD`. There is no public sign-up. To recreate or refresh
that account from the environment later:

```bash
npm run seed:admin
```

### 4. Start both apps

```bash
npm run dev          # API on http://localhost:5000 + web on http://localhost:5173
```

Or separately:

```bash
npm run dev:api      # Express (node --watch)
npm run dev:web      # Vite dev server
```

Open **http://localhost:5173** — the album is readable straight away, no account needed.
To edit anything, sign in at `/login` with the administrator credentials from `server/.env`, then
change the password in **Dashboard → Profile**.

---

## Database

- **Development (default):** `MONGODB_URI` empty → the API starts an embedded MongoDB
  (`mongodb-memory-server`) whose data is **persisted** to `server/.data/mongo`, so your memories
  survive restarts. Nothing to install.
- **Production / real database:** set `MONGODB_URI` (Atlas, Docker, local `mongod`). The same
  Mongoose models, indexes and validation are used either way.

## Image storage

- **Cloudinary** is used when `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and
  `CLOUDINARY_API_SECRET` are all set.
- Otherwise images are optimised with **Sharp** (auto-rotate → max 2000 px **WebP** + 900 px
  thumbnail) and written to `server/uploads`. They are streamed through
  `GET /api/photos/image/:filename`, never as public static files, so the storage folder stays
  outside the web root while visitors can still load them. Responses carry a long-lived
  `Cache-Control: public, max-age=604800, immutable` header because filenames change on replace.
- Limits: JPG/PNG/WebP only, 8 MB per file (the browser shrinks photos before
  uploading), 20 files per request — larger selections are split into batches, so a
  single memory can hold any number of photos.

---

## Production build

```bash
npm run build                       # type-check + Vite build into client/dist
NODE_ENV=production npm start       # Express serves the API and the SPA
```

In production:

- Set `CLIENT_URL` to the public origin (CORS + links) and `MONGODB_URI`, `JWT_SECRET`.
- Behind a reverse proxy also set `TRUST_PROXY=true` (and `COOKIE_DOMAIN` if needed).
- Auth cookies become `Secure` automatically; Helmet enables a strict CSP.

### Deploying to Vercel (SPA + API in one project)

`vercel.json` builds the SPA into `client/dist` and routes every `/api/*` request to one
serverless function (`api/[...path].mjs`), which boots the same Express app used by
`npm start`. Because the site and the API share an origin, the auth cookie stays
first-party and every write keeps its CSRF header — sign in, create, edit and delete all
work exactly like locally.

`vercel.json` also sets a lean `installCommand`: it installs only the client dev
dependencies (for `tsc` + Vite) and the server production dependencies, skipping the
heavy dev-only embedded MongoDB binary. The root `postinstall` likewise skips `server/`
when `VERCEL` is set.

Serverless has no local disk and no embedded MongoDB, so these variables are required
(Project → Settings → Environment Variables):

| Variable | Why |
| --- | --- |
| `MONGODB_URI` | MongoDB Atlas URI (allow Vercel's IPs, e.g. `0.0.0.0/0` in Atlas Network Access). Without it the API answers `503` with a startup message. |
| `JWT_SECRET` | 48+ random characters (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`). |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | Image storage. Without them uploads are rejected with a clear message instead of vanishing on the next deploy. |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | The first administrator is created on the first request (`ADMIN_PASSWORD` needs 8+ characters). |
| `CLIENT_URL` | Public origin, e.g. `https://your-app.vercel.app` (comma separated for several). |
| `NODE_ENV` | `production` (Vercel sets this automatically). |

Then run `vercel` (or import the repository in the dashboard) — the build command,
output directory, install command and function settings all come from `vercel.json`.
`TRUST_PROXY` is enabled automatically on serverless hosts so rate limiting sees the
real visitor IP.

Hosted limits worth knowing:

- Vercel rejects request bodies above ~4.5MB. The API advertises `MAX_UPLOAD_REQUEST_MB`
  (default 4) plus the file-count limit, and the browser downsizes photos to ≤2000px WebP
  and splits big selections into batches, so a 50-photo memory still saves across several
  requests.
- Function instances are short-lived: `server/src/serverless.js` memoises the MongoDB
  connection and the admin bootstrap per warm instance.
- A split deployment (SPA on Vercel, API elsewhere) is also possible with `VITE_API_URL`
  and extra origins in `CLIENT_URL`, but the two hosts must stay on the same site and set
  `COOKIE_DOMAIN`, because the auth cookie is `SameSite=Strict`.

### Deploying to Cloudflare Workers (D1 + R2)

The `worker/` folder is a dependency-free port of the Express API that runs on Cloudflare Workers,
with **D1** (SQLite) for data and **Workers KV** (or **R2** when enabled) for images. The same Worker serves the built React SPA from
`client/dist` via Workers Static Assets, so everything lives on one origin and the
cookie + CSRF contract is unchanged. `server/` and `api/` remain for local MongoDB / Vercel use.

`wrangler.jsonc` wires it together:

- `build.command` runs `npm run build` (Vite + `tsc`) during `wrangler dev` / `wrangler deploy`.
- `assets.directory` is `./client/dist` with SPA fallback; `/api` and `/api/*` hit the Worker first.
- Bindings: `DB` (D1, database `best-memories-db`) and `IMAGES_KV` (Workers KV namespace `best-memories-images`). If an R2 bucket is bound as `IMAGES`, it is used automatically instead.
- Browser-side `prepareImage()` turns each photo into a ≤2000px WebP plus a 900px thumbnail before
  upload (the Worker has no native image codec); the extra files are sent as `thumbs` / `imageThumb`
  and served from `GET /api/photos/image/:filename` with immutable caching. Old images are deleted
  from KV/R2 (and the PoP cache) whenever they are replaced or removed.

One-time setup:

```bash
npx wrangler login
npx wrangler d1 create best-memories-db          # copy the database_id into wrangler.jsonc
npx wrangler kv namespace create best-memories-images   # copy the id into wrangler.jsonc
# Optional, when R2 is enabled on the account:
# npx wrangler r2 bucket create best-memories-images  (then add an r2_buckets "IMAGES" binding)
```

Set the runtime secrets under **Workers & Pages → best-memories → Settings → Variables and Secrets**
(or in `.dev.vars` for local `wrangler dev`):

| Name | Why |
| --- | --- |
| `JWT_SECRET` | Long random string used to sign session tokens. |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | First administrator, created automatically on first boot if no user exists. |
| `ADMIN_NAME` / `PARTNER_NAME` / `ANNIVERSARY_DATE` | Optional couple defaults for the first run. |
| `CLIENT_URL` | Public origin (`https://best-memories.kheourtsokhy.workers.dev`), already in `vars`. |
| `PBKDF2_ITERATIONS` | Optional; defaults to `15000` to fit the Workers Free plan's CPU budget. |

Local Worker dev + smoke test:

```bash
npm run dev:worker          # builds the client, serves SPA + API on http://127.0.0.1:8787
npm run test:worker         # end-to-end API checks against a running dev server
```

For **Workers Builds**, connect the repository to the `best-memories` Worker; Cloudflare runs
`npm install` (the root `postinstall` skips `server/` when `WORKERS_CI` is set) and then
`npx wrangler deploy`, which builds the client and uploads the assets + Worker.

---

## API overview

All routes are prefixed with `/api`. **Reading is open:** every `GET` below answers without a
session, which is what lets a visitor browse the album. `GET /auth/session` still bootstraps the
login state and returns the couple settings either way, so guests see the real names and hero photo.

Anything that changes data (`POST`, `PUT`, `PATCH`, `DELETE`) plus `GET /auth/me` requires a valid
session cookie, and mutating requests also require the `x-csrf-token` header matching the `ols_csrf`
cookie.

| Method & path | Purpose | Access |
| --- | --- | --- |
| `GET /auth/session` | Session bootstrap + couple settings | public |
| `POST /auth/login` · `POST /auth/logout` | Login, logout | public |
| `GET /auth/me` · `PATCH /auth/account` · `PATCH /auth/password` | Profile, account details, password | owner |
| `GET /photos` · `GET /photos/:id` | Photo memories | public |
| `POST /photos` · `PUT/DELETE /photos/:id` | Create, replace, delete photos (multipart) | owner |
| `GET /photos/image/:filename` | Image delivery (local storage mode) | public |
| `GET /timeline` | Timeline chapters | public |
| `POST /timeline` · `PUT/DELETE /timeline/:id` | Create, edit, delete chapters | owner |
| `GET /letters` · `GET /letters/:id` | Love letters | public |
| `POST /letters` · `PUT/DELETE /letters/:id` | Write, edit, delete letters | owner |
| `GET /special-dates` | Special days + countdown metadata | public |
| `POST /special-dates` · `PUT/DELETE /special-dates/:id` | Create, edit, delete special days | owner |
| `GET /settings` | Couple profile (names, headline, anniversary, hero photo) | public |
| `PUT /settings` | Edit the couple profile | owner |
| `GET /dashboard` | Counts, recent uploads, upcoming dates, storage info | public |

The client mirrors this rule with `useAuth().isAuthenticated`: add buttons, card edit/delete
actions, the dashboard route and the empty-state actions are simply not rendered for visitors, so
nobody ever sees a control that would answer `401`.

---

## Tests

With the API running and `server/.env` configured (the suite uses the admin credentials from it):

```bash
npm --prefix server run test:api
```

The suite performs ~44 checks covering authentication, CSRF rejection, validation errors, photo
upload/replace/delete with real files, public image delivery and cache headers, anonymous reads of
every content endpoint, rejection of anonymous writes, timeline/letter/special-date CRUD, settings,
dashboard, and that a visitor keeps read access after logging out. Current status:
**44 passed, 0 failed**.

Frontend type-safety and build:

```bash
npm --prefix client run build        # tsc --noEmit && vite build
```

---

## Notes

- The relationship anniversary defaults to **2025-08-01** via `ANNIVERSARY_DATE` and can be edited in
  **Dashboard → Profile**; the home counter and special-day countdowns update immediately.
- Photo categories: First Date, Travel, Birthday, Anniversary, Daily Memories, Special Moments.
- Reduced-motion preferences disable the decorative animations automatically.
- Never commit `server/.env` — it is git-ignored, as are `server/uploads` and the embedded database.
