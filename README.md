# Anil Kumar Vijayagiri — Portfolio

Responsive, safe-area-aware single-page portfolio with dark mode by default, opt-in tactile interface sounds, the original Signal Hunt mini-game, and a ten-game Playground.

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

The downloadable resume is served from `public/Anil-Kumar-Vijayagiri-CV.pdf`. Contact information and resume details are included in the site. Dark mode is the default; a visitor’s explicit theme choice is saved in `localStorage`.

## Sound and Playground

Interface sounds are enabled by default and can be turned off with the sound button in the navigation. The preference is saved in `localStorage`; all effects are generated with one lazily created Web Audio context. Touch and scroll gestures trigger short sounds, including a louder sine-wave tap and scroll cue; navigation and game events keep their distinct short sounds, and achievements get a quiet two-note accent. There are no audio files or background music.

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

The activity dashboard is backed by Vercel serverless functions and Supabase PostgreSQL. During local development, and in production only when the API explicitly reports that Supabase is not configured, it displays deterministic illustrative values with irregular work streaks and occasional quiet weeks, clearly marked **DEMO · NOT LIVE**. Sample values are never sent to or mixed with the real analytics API. Transient API errors do not fall back to sample data.

### Connect real activity data

1. Create or select a Supabase project.
2. Run [`supabase/activity-schema.sql`](./supabase/activity-schema.sql) in the Supabase SQL Editor.
3. In the linked Vercel project, add these **Production** environment variables:
   - `SUPABASE_URL` — the project URL.
   - `SUPABASE_SERVICE_ROLE_KEY` — the server-only service role key. Never prefix this with `VITE_` or expose it in browser code.
   - `CRON_SECRET` — a long random secret used only by the scheduled 400-day retention cleanup.
4. Redeploy. `GET /api/activity/dashboard` should return 365 UTC-day aggregates, a 400-day session/event summary, and grouped feed entries. If the variables are missing, it explicitly returns `configured: false`; the UI clearly distinguishes the unconfigured demo from real activity. Schema or database errors remain visible as service failures, not demo data.

`POST /api/activity/track` validates an allowlist, uses event UUIDs for idempotency, and enforces per-session rate limits. The database stores an anonymous per-tab session UUID, coarse event/section/game categories, UTC server time, optional Vercel country code, and coarse device class. It stores no IP address, user agent, identity, email, or arbitrary page payload. Raw rows are pruned after 400 days; the public dashboard exposes only aggregates and feed groups with at least three distinct sessions. Session totals describe browser sessions, not identified people. Activity requests are disabled in local development and browser-automation sessions; visitors can also select **Exclude this browser** in the dashboard or use `?activity=off`.

Until Supabase is configured, the clocks and scroll guide remain fully functional. Only the dashboard API’s explicit `configured: false` response (or legacy “not configured” 503) enables the clearly marked sample dashboard. Transient errors never substitute demo values for real statistics.

## April assistant

April is a Cloudflare Workers AI-backed portfolio chat with an original pixel-art character. Her eyes and head subtly follow pointer or touch movement and stay still when reduced motion is requested. Chat is served by the Vercel function at `/api/april`. The default model is `@cf/meta/llama-3.1-8b-instruct-fast`; `CLOUDFLARE_AI_MODEL` can override it. Credentials remain on the server and are never included in browser code.

1. In the Cloudflare dashboard, open Workers AI and create a Workers AI API token. A custom token needs both `Workers AI - Read` and `Workers AI - Edit` permissions.
2. Copy the Cloudflare account ID from the Workers AI dashboard.
3. Add `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` to the linked Vercel project for the environments you use. Never prefix credentials with `VITE_` or commit them to the repository.
4. Optionally set `CLOUDFLARE_AI_MODEL` to a model available to your account. The default is `@cf/meta/llama-3.1-8b-instruct-fast`.
5. Redeploy. April checks that both server-side credentials are configured before enabling chat.

The assistant sends the current conversation (up to ten short messages) to Cloudflare Workers AI to generate replies. It does not save chat history. Visitors are told not to share sensitive information. The API applies input-size checks, a request timeout, same-origin validation, bot filtering, and a best-effort per-session request throttle. Workers AI has a daily free allocation; usage limits and model availability are controlled by Cloudflare. Vite’s static local server does not run Vercel functions, so April reports that the model API is unavailable there; test the complete chat on Vercel or with Vercel’s local development server and server-side credentials.
