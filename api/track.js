// POST /api/track
// Records page views and play time for the owner dashboard.
// Body: { anonId, events: [ { type, ... } ] }
//   pageview       { path, referrer }
//   play           { sessionId, game, seconds }   start of a play, then every 30 seconds, and when the page closes
//   identify       { token }                      links this device to the player's account after they sign in

"use strict";

const { env, hasDatabase, db, userFromToken, readBody, cors, send, deviceOf, clip, UUID } = require("./_lib");

const MAX_SESSION_SECONDS = 6 * 60 * 60;

function referrerHost(value) {
  try {
    const host = new URL(String(value)).hostname.replace(/^www\./, "");
    return /(^|\.)tntgames\.fun$/.test(host) ? null : host.slice(0, 100);
  } catch (err) {
    return null;
  }
}

module.exports = async function handler(req, res) {
  if (!cors(req, res)) return;
  if (req.method !== "POST") return send(res, 405, { error: "Use POST." });

  const e = env();
  if (!hasDatabase(e)) return send(res, 202, { ok: true, stored: false });

  const body = readBody(req);
  const anonId = clip(body.anonId, 64);
  if (!UUID.test(anonId)) return send(res, 400, { error: "Missing anonId." });

  const device = deviceOf(req.headers["user-agent"]);
  if (device === "bot") return send(res, 202, { ok: true, stored: false });
  const country = clip(req.headers["x-vercel-ip-country"], 8) || null;

  const events = Array.isArray(body.events) ? body.events.slice(0, 10) : [];
  const views = [];
  const plays = new Map();

  for (const ev of events) {
    if (!ev || typeof ev !== "object") continue;
    if (ev.type === "pageview") {
      views.push({ anon_id: anonId, path: clip(ev.path, 200) || "/", referrer: referrerHost(ev.referrer), device, country });
    } else if (ev.type === "play") {
      const id = clip(ev.sessionId, 64);
      const game = clip(ev.game, 64);
      if (!UUID.test(id) || !game) continue;
      const seconds = Math.max(0, Math.min(MAX_SESSION_SECONDS, Math.round(Number(ev.seconds) || 0)));
      plays.set(id, { id, anon_id: anonId, game, seconds, last_seen_at: new Date().toISOString(), device, country, referrer: referrerHost(ev.referrer) });
    } else if (ev.type === "identify") {
      const user = await userFromToken(e, ev.token).catch(() => null);
      if (user) {
        await db(e, "/rest/v1/anon_links?on_conflict=anon_id", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
          body: [{ anon_id: anonId, user_id: user.id, linked_at: new Date().toISOString() }]
        }).catch((err) => console.error("track: identify failed", err.message));
      }
    }
  }

  try {
    if (views.length) {
      await db(e, "/rest/v1/page_views", { method: "POST", headers: { Prefer: "return=minimal" }, body: views });
    }
    if (plays.size) {
      // Same session id = same play: the row is created the first time and updated after that.
      await db(e, "/rest/v1/play_sessions?on_conflict=id", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: Array.from(plays.values())
      });
    }
  } catch (err) {
    console.error("track: write failed", err.message);
    return send(res, 202, { ok: true, stored: false });
  }
  return send(res, 202, { ok: true, stored: true });
};
