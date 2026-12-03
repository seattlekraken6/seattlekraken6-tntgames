// GET /api/admin-stats?days=30
// Returns the dashboard numbers. Needs the dashboard password (ADMIN_PASSWORD in Vercel),
// sent by the /admin page in the "X-Admin-Password" header.

"use strict";

const { env, hasDatabase, db, samePassword, cors, send } = require("./_lib");

module.exports = async function handler(req, res) {
  if (!cors(req, res)) return;
  if (req.method !== "GET") return send(res, 405, { error: "Use GET." });

  const e = env();
  if (!e.adminPassword) return send(res, 503, { error: "Set ADMIN_PASSWORD in Vercel (Settings -> Environment Variables), then redeploy." });

  if (!samePassword(req.headers["x-admin-password"], e.adminPassword)) {
    await new Promise((r) => setTimeout(r, 800)); // slows down guessing
    return send(res, 401, { error: "That password isn't right." });
  }

  if (!hasDatabase(e)) return send(res, 503, { error: "The database isn't connected yet. Add SUPABASE_URL and SUPABASE_SECRET_KEY in Vercel." });

  const days = Math.max(1, Math.min(365, parseInt((req.query && req.query.days) || "30", 10) || 30));
  try {
    const stats = await db(e, "/rest/v1/rpc/admin_stats", { method: "POST", body: { days } });
    // Health check for the dashboard: when did anything last arrive, and how many plays
    // came in today, including short ones the totals leave out (under 10 seconds).
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const [lastPlay, lastView, today] = await Promise.all([
      db(e, "/rest/v1/play_sessions?select=last_seen_at,game,seconds&order=last_seen_at.desc&limit=1"),
      db(e, "/rest/v1/page_views?select=created_at,path&order=created_at.desc&limit=1"),
      db(e, "/rest/v1/play_sessions?select=seconds&started_at=gte." + encodeURIComponent(since) + "&limit=5000")
    ]).catch(() => [[], [], []]);
    stats.health = {
      last_play: (lastPlay && lastPlay[0]) || null,
      last_view: (lastView && lastView[0]) || null,
      plays_24h: (today || []).length,
      short_plays_24h: (today || []).filter((r) => r.seconds < 10).length
    };
    return send(res, 200, stats);
  } catch (err) {
    console.error("admin-stats:", err.message);
    return send(res, 500, { error: "Couldn't load the numbers. Check that supabase/schema.sql has been run in Supabase." });
  }
};
