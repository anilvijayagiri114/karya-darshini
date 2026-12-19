import { timingSafeEqual } from "node:crypto";
import { callSupabaseRpc, getSupabaseConfig, respondNotConfigured } from "../../server/activity-api.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const secret = process.env.CRON_SECRET;
  if (!secret) return res.status(503).json({ error: "The activity retention job is not configured." });
  const expected = Buffer.from(`Bearer ${secret}`);
  const provided = Buffer.from(req.headers.authorization || "");
  if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) {
    return res.status(401).json({ error: "Unauthorized." });
  }

  const config = getSupabaseConfig();
  if (!config) return respondNotConfigured(res);

  try {
    const deletedEvents = await callSupabaseRpc(config, "prune_portfolio_activity_events", {});
    return res.status(200).json({ deletedEvents });
  } catch (error) {
    console.error("[activity-api] Retention cleanup failed.", error);
    return res.status(502).json({ error: "Activity retention cleanup failed." });
  }
}
