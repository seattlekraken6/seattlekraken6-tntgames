// Shared helpers for the TNTgames server functions in /api.
// Files starting with "_" aren't turned into web addresses by Vercel.
//
// Settings come from Vercel: Project -> Settings -> Environment Variables.
//   SUPABASE_URL          https://xxxx.supabase.co
//   SUPABASE_SECRET_KEY   the secret key (sb_secret_...) or legacy service_role key. Never put this in the site's files.
//   RESEND_API_KEY        for sending feedback emails
//   FEEDBACK_FROM         e.g. "TNTgames Feedback <feedback@tntgames.fun>"
//   FEEDBACK_TO           comma-separated list (defaults to the two owner addresses below)
//   ADMIN_EMAILS          comma-separated list of accounts that can open /admin (same default)

"use strict";

const OWNER_EMAILS = ["michael.jose6@icloud.com", "michaeljose2345@gmail.com"];

function list(value, fallback) {
  const items = String(value || "").split(",").map((s) => s.trim()).filter(Boolean);
  return items.length ? items : fallback;
}

function env() {
  return {
    supabaseUrl: (process.env.SUPABASE_URL || "").replace(/\/+$/, ""),
    supabaseKey: process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "",
    resendKey: process.env.RESEND_API_KEY || "",
    feedbackFrom: process.env.FEEDBACK_FROM || "TNTgames Feedback <feedback@tntgames.fun>",
    feedbackTo: list(process.env.FEEDBACK_TO, OWNER_EMAILS),
    adminEmails: list(process.env.ADMIN_EMAILS, OWNER_EMAILS).map((e) => e.toLowerCase())
  };
}

function hasDatabase(e) {
  return !!(e.supabaseUrl && e.supabaseKey);
}

// Headers for calling Supabase with the secret key. New-style keys go in "apikey" only;
// legacy service_role keys are JWTs and also need the Authorization header.
function dbHeaders(e, extra) {
  const h = Object.assign({ apikey: e.supabaseKey, "Content-Type": "application/json" }, extra || {});
  if (/^eyJ/.test(e.supabaseKey)) h.Authorization = "Bearer " + e.supabaseKey;
  return h;
}

async function db(e, path, options) {
  const opts = options || {};
  const res = await fetch(e.supabaseUrl + path, {
    method: opts.method || "GET",
    headers: dbHeaders(e, opts.headers),
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body)
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error("Supabase " + res.status + " on " + path + ": " + text.slice(0, 300));
  }
  const type = res.headers.get("content-type") || "";
  return type.includes("json") ? res.json() : null;
}

// Checks a signed-in player's access token and returns their account, or null.
async function userFromToken(e, token) {
  if (!token || !hasDatabase(e)) return null;
  const res = await fetch(e.supabaseUrl + "/auth/v1/user", {
    headers: { apikey: e.supabaseKey, Authorization: "Bearer " + token }
  });
  if (!res.ok) return null;
  const user = await res.json().catch(() => null);
  return user && user.id ? user : null;
}

// Request bodies arrive as JSON, or as text when sent with navigator.sendBeacon.
function readBody(req) {
  const b = req.body;
  if (b && typeof b === "object" && !Buffer.isBuffer(b)) return b;
  try {
    return JSON.parse(Buffer.isBuffer(b) ? b.toString("utf8") : String(b || "{}"));
  } catch (err) {
    return {};
  }
}

// Origins allowed to call the API from a browser: the site itself and the games it hosts.
const ALLOWED_ORIGINS = [
  /^https:\/\/(www\.)?tntgames\.fun$/,
  /^https:\/\/seattlekraken6-tntgames(-[a-z0-9-]+)?\.vercel\.app$/,
  /^https:\/\/seattlekraken6-drive-to-survive(-[a-z0-9-]+)?\.vercel\.app$/,
  /^https:\/\/retro-rink(-[a-z0-9-]+)?\.vercel\.app$/,
  /^https:\/\/city-remix-bowl(-[a-z0-9-]+)?\.vercel\.app$/,
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/
];

// Returns false (and answers the request) for preflight requests.
function cors(req, res) {
  const origin = req.headers.origin || "";
  if (ALLOWED_ORIGINS.some((re) => re.test(origin))) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.setHeader("Access-Control-Max-Age", "86400");
  }
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return false;
  }
  return true;
}

function send(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}

function deviceOf(ua) {
  const s = String(ua || "");
  if (/bot|crawl|spider|slurp|preview|headless/i.test(s)) return "bot";
  if (/iPad|Tablet|(Android(?!.*Mobile))/i.test(s)) return "tablet";
  if (/Mobi|iPhone|Android/i.test(s)) return "phone";
  return "computer";
}

function clip(value, max) {
  return String(value == null ? "" : value).replace(/\u0000/g, "").trim().slice(0, max);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

module.exports = { env, hasDatabase, db, userFromToken, readBody, cors, send, deviceOf, clip, UUID };
