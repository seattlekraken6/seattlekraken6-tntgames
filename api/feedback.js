// POST /api/feedback
// Saves a feedback message and emails it to the site owner (FEEDBACK_TO).

"use strict";

const { env, hasDatabase, db, userFromToken, readBody, cors, send, clip } = require("./_lib");

const KINDS = { bug: "Bug", idea: "Idea", other: "Something else" };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

module.exports = async function handler(req, res) {
  if (!cors(req, res)) return;
  if (req.method !== "POST") return send(res, 405, { error: "Use POST." });

  const e = env();
  const body = readBody(req);

  // Bots fill in every field, including the hidden "website" one. Pretend it worked.
  if (body.website) return send(res, 200, { ok: true });

  const message = clip(body.message, 4000);
  const email = clip(body.email, 200);
  const kind = KINDS[body.kind] ? body.kind : "other";
  const game = clip(body.game, 64) || null;
  const page = clip(body.page, 200) || null;
  const anonId = clip(body.anonId, 64) || null;

  if (message.length < 3) return send(res, 400, { error: "Please write a little more before sending." });
  if (email && !EMAIL.test(email)) return send(res, 400, { error: "That email address doesn't look right. Check it or leave it empty." });

  const canStore = hasDatabase(e);
  const canEmail = !!e.resendKey;
  if (!canStore && !canEmail) {
    return send(res, 503, { error: "Feedback isn't switched on yet. Please try again later." });
  }

  const user = await userFromToken(e, body.token).catch(() => null);

  let saved = false;
  let id = null;
  if (canStore) {
    try {
      const rows = await db(e, "/rest/v1/feedback", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: { kind, message, email: email || (user && user.email) || null, game, page, anon_id: anonId, user_id: user ? user.id : null }
      });
      id = rows && rows[0] ? rows[0].id : null;
      saved = true;
    } catch (err) {
      console.error("feedback: save failed", err.message);
    }
  }

  let emailed = false;
  if (canEmail) {
    const replyTo = email || (user && user.email) || "";
    const lines = [
      KINDS[kind] + (game ? " about " + game : ""),
      "",
      message,
      "",
      "From: " + (replyTo || "no email given") + (user ? " (signed in)" : ""),
      "Page: " + (page || "unknown"),
      "Sent: " + new Date().toISOString()
    ];
    const subject = "TNTgames feedback: " + KINDS[kind] + (game ? " (" + game + ")" : "") + " - " + message.replace(/\s+/g, " ").slice(0, 60);
    try {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: "Bearer " + e.resendKey, "Content-Type": "application/json" },
        body: JSON.stringify(Object.assign(
          { from: e.feedbackFrom, to: e.feedbackTo, subject, text: lines.join("\n") },
          replyTo ? { reply_to: replyTo } : {}
        ))
      });
      if (!r.ok) throw new Error("Resend " + r.status + ": " + (await r.text()).slice(0, 300));
      emailed = true;
    } catch (err) {
      console.error("feedback: email failed", err.message);
    }
  }

  if (saved && emailed && id != null) {
    await db(e, "/rest/v1/feedback?id=eq." + encodeURIComponent(id), { method: "PATCH", body: { emailed: true } }).catch(() => {});
  }

  if (!saved && !emailed) return send(res, 502, { error: "Your feedback couldn't be sent right now. Please try again in a minute." });
  return send(res, 200, { ok: true });
};
