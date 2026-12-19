# Anil Kumar Vijayagiri — Portfolio

Responsive, safe-area-aware single-page portfolio with light and dark themes, opt-in tactile interface sounds, the original Signal Hunt mini-game, and a ten-game Playground.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (by default, `http://127.0.0.1:5173/`).

## Production build

```bash
npm run build
npm run preview
```

The downloadable resume is served from `public/Anil-Kumar-Vijayagiri-CV.pdf`. Contact information and resume details are included in the site.

## Sound and Playground

Interface sounds are off until enabled with the sound button in the navigation. The preference is saved in `localStorage`; all effects are generated with one lazily created Web Audio context. Basic taps use a soft, paired footstep-style click with a brief rising squeak; navigation and game events keep their distinct short sounds, and achievements get a quiet two-note accent. There are no audio files, background music, or scroll sounds.

Open **The Playground** from the navigation, choose **Play Now**, then start the game. Best scores are saved in the current browser.

| Game | How to play |
| --- | --- |
| Reflex Rush | Tap only after the signal turns green; complete five rounds. |
| Memory Matrix | Flip tiles to match all eight pairs. |
| Type Blitz | Type the displayed phrase before the timer ends. |
| Number Ninja | Remember each number string and submit it. |
| Sequence Sync | Repeat the light pattern with the pads or keys `1`–`4`. |
| Maze Runner | Find the exit with arrow keys, `WASD`, or the touch D-pad. |
| Pixel Pop | Tap bright targets and avoid outlined decoys. |
| Merge Lab | Merge equal tiles with arrow keys, `WASD`, or swipe. |
| Color Trap | Select the ink color, not the word; keyboard focus works on each answer. |
| Orbit Escape | Dodge debris with arrows, `A`/`D`, the touch controls, or by dragging. |

## Global Activity Intelligence

The world clocks use the browser's `Intl.DateTimeFormat` with IANA timezones and update locally; they require no external service. The Knowledge Graph progress rail uses the actual document scroll position.

The activity dashboard is backed by Vercel serverless functions and Supabase PostgreSQL. It intentionally shows an unavailable state—not sample or estimated statistics—until a Supabase project is connected.

### Connect real activity data

1. Create or select a Supabase project.
2. Run [`supabase/activity-schema.sql`](./supabase/activity-schema.sql) in the Supabase SQL Editor.
3. In the linked Vercel project, add these **Production** environment variables:
   - `SUPABASE_URL` — the project URL.
   - `SUPABASE_SERVICE_ROLE_KEY` — the server-only service role key. Never prefix this with `VITE_` or expose it in browser code.
   - `CRON_SECRET` — a long random secret used only by the scheduled 400-day retention cleanup.
4. Redeploy. `GET /api/activity/dashboard` should return 365 UTC-day aggregates, a 400-day session/event summary, and grouped feed entries. If the variables or schema are missing, the dashboard reports the backend error and keeps all statistics blank.

`POST /api/activity/track` validates an allowlist, uses event UUIDs for idempotency, and enforces per-session rate limits. The database stores an anonymous per-tab session UUID, coarse event/section/game categories, UTC server time, optional Vercel country code, and coarse device class. It stores no IP address, user agent, identity, email, or arbitrary page payload. Raw rows are pruned after 400 days; the public dashboard exposes only aggregates and feed groups with at least three distinct sessions. Session totals describe browser sessions, not identified people. Activity requests are disabled in local development and browser-automation sessions; visitors can also select **Exclude this browser** in the dashboard or use `?activity=off`.

Until Supabase is configured, the clocks and scroll guide remain fully functional, while the activity API returns HTTP 503 and the dashboard clearly says that analytics are unavailable.
