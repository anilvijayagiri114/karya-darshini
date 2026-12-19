const eventTypes = new Set([
  "session_start",
  "section_view",
  "project_interaction",
  "game_launch",
  "game_completion",
  "resume_download",
  "contact_click",
  "github_click",
  "linkedin_click",
]);

const sections = new Set([
  "top",
  "about",
  "work",
  "skills",
  "experience",
  "arcade",
  "playground",
  "global-activity",
  "contact",
  "general",
]);

const gameIds = new Set([
  "reflex-rush",
  "memory-matrix",
  "type-blitz",
  "number-ninja",
  "sequence-sync",
  "maze-runner",
  "pixel-pop",
  "merge-lab",
  "color-trap",
  "orbit-escape",
]);

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && serviceKey ? { url, serviceKey } : undefined;
}

export function isSameOriginRequest(req) {
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (!origin || !host) return false;

  try {
    return new URL(origin).host.toLowerCase() === host.toLowerCase();
  } catch {
    return false;
  }
}

export function isLikelyBot(req) {
  const userAgent = req.headers["user-agent"] || "";
  return !userAgent || /bot|crawler|spider|headless|lighthouse|pagespeed/i.test(userAgent);
}

export function validateEvent(event) {
  if (!event || typeof event !== "object" || Array.isArray(event)) return undefined;
  if (!uuidPattern.test(event.eventId || "") || !uuidPattern.test(event.sessionId || "")) return undefined;
  if (!eventTypes.has(event.type)) return undefined;
  if (!sections.has(event.section)) return undefined;
  if (!["desktop", "mobile", "tablet"].includes(event.deviceCategory)) return undefined;

  const gameId = event.gameId || null;
  if (gameId && (!gameIds.has(gameId) || !["game_launch", "game_completion"].includes(event.type))) {
    return undefined;
  }

  return { ...event, gameId };
}

export async function callSupabaseRpc(config, procedure, payload) {
  const response = await fetch(`${config.url}/rest/v1/rpc/${procedure}`, {
    method: "POST",
    headers: {
      apikey: config.serviceKey,
      authorization: `Bearer ${config.serviceKey}`,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify(payload),
    cache: "no-store",
  });

  if (!response.ok) {
    console.error(`[activity-api] Supabase RPC ${procedure} returned HTTP ${response.status}`);
    throw new Error("The activity database request failed.");
  }
  return response.json();
}

export function respondNotConfigured(res) {
  return res.status(503).json({
    error: "Activity analytics are not configured. Add the Supabase project URL and server key in Vercel.",
  });
}
