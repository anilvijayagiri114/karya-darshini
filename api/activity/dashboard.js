import { callSupabaseRpc, getSupabaseConfig } from "../../server/activity-api.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const config = getSupabaseConfig();
  if (!config) {
    return res.status(200).json({
      configured: false,
      error: "Activity analytics are not configured. Add the Supabase project URL and server key in Vercel.",
    });
  }

  try {
    const dashboard = await callSupabaseRpc(config, "get_portfolio_activity_dashboard", { p_days: 365 });
    return res.status(200).json(dashboard);
  } catch (error) {
    console.error("[activity-api] Dashboard read failed.", error);
    return res.status(502).json({ error: "Activity data is temporarily unavailable." });
  }
}
