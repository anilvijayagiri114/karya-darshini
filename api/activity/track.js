import {
  callSupabaseRpc,
  getSupabaseConfig,
  isLikelyBot,
  isSameOriginRequest,
  respondNotConfigured,
  validateEvent,
} from "../../server/activity-api.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }
  if (!isSameOriginRequest(req)) return res.status(403).json({ error: "Same-origin requests only." });
  if (isLikelyBot(req)) return res.status(204).end();

  const config = getSupabaseConfig();
  if (!config) return respondNotConfigured(res);

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: "Invalid JSON payload." });
    }
  }

  const events = Array.isArray(body?.events) ? body.events : [body];
  if (events.length < 1 || events.length > 8) {
    return res.status(400).json({ error: "Send between one and eight events." });
  }

  const validatedEvents = events.map(validateEvent);
  if (validatedEvents.some((event) => !event)) {
    return res.status(400).json({ error: "An event contains invalid fields." });
  }

  const countryHeader = req.headers["x-vercel-ip-country"];
  const countryCode = typeof countryHeader === "string" && /^[A-Z]{2}$/.test(countryHeader) && countryHeader !== "XX"
    ? countryHeader
    : null;

  try {
    for (const event of validatedEvents) {
      await callSupabaseRpc(config, "record_portfolio_activity_event", {
        p_event_id: event.eventId,
        p_session_id: event.sessionId,
        p_event_type: event.type,
        p_section: event.section,
        p_game_id: event.gameId,
        p_device_category: event.deviceCategory,
        p_country_code: countryCode,
      });
    }
    return res.status(202).json({ accepted: validatedEvents.length });
  } catch (error) {
    console.error("[activity-api] Event collection failed.", error);
    return res.status(502).json({ error: "Activity could not be stored right now." });
  }
}
