// GET /api/admin-stats?days=30
// Returns the dashboard numbers. Only works for signed-in accounts listed in ADMIN_EMAILS.

"use strict";

const { env, hasDatabase, db, userFromToken, cors, send } = require("./_lib");

module.exports = async function handler(req, res) {
  if (!cors(req, res)) return;
  if (req.method !== "GET") return send(res, 405, { error: "Use GET." });

  const e = env();
  if (!hasDatabase(e)) return send(res, 503, { error: "The database isn't connected yet. Add SUPABASE_URL and SUPABASE_SECRET_KEY in Vercel." });

  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const user = await userFromToken(e, token).catch(() => null);
  if (!user) return send(res, 401, { error: "Sign in to see the dashboard." });

  const email = String(user.email || "").toLowerCase();
  if (!e.adminEmails.includes(email)) return send(res, 403, { error: "This page is only for the site owner." });

  const days = Math.max(1, Math.min(365, parseInt((req.query && req.query.days) || "30", 10) || 30));
  try {
    const stats = await db(e, "/rest/v1/rpc/admin_stats", { method: "POST", body: { days } });
    return send(res, 200, stats);
  } catch (err) {
    console.error("admin-stats:", err.message);
    return send(res, 500, { error: "Couldn't load the numbers. Check that supabase/schema.sql has been run in Supabase." });
  }
};
