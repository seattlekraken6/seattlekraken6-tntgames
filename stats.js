/*
  TNTgames anonymous stats (loaded on every page)
  -----------------------------------------------
  Counts page views and play time for the owner dashboard (/admin). Each browser gets a
  random id so visitors can be counted without knowing who they are; no names or emails.
  Stays switched off until the database settings are added in Vercel (see README.md).
*/

(function () {
  var C = window.TNT_CONFIG || {};
  var enabled = !!C.stats;

  function getItem(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function setItem(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } }

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = new Uint8Array(16);
    crypto.getRandomValues(b);
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var h = Array.prototype.map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join("");
    return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
  }

  var anonId = getItem("tnt.anon");
  if (!/^[0-9a-f-]{36}$/.test(anonId || "")) { anonId = uuid(); setItem("tnt.anon", anonId); }

  function track(events, useBeacon) {
    if (!enabled) return;
    var body = JSON.stringify({ anonId: anonId, events: [].concat(events) });
    try {
      if (useBeacon && navigator.sendBeacon) {
        navigator.sendBeacon("/api/playtime", new Blob([body], { type: "text/plain" }));
        return;
      }
      fetch("/api/playtime", { method: "POST", headers: { "Content-Type": "application/json" }, body: body, keepalive: true }).catch(function () {});
    } catch (e) { /* stats are best-effort */ }
  }

  var referrer = "";
  try {
    if (document.referrer && new URL(document.referrer).origin !== location.origin) referrer = document.referrer;
  } catch (e) { /* ignore */ }

  if (!/^\/admin/.test(location.pathname)) track({ type: "pageview", path: location.pathname, referrer: referrer });

  window.TNTStats = { enabled: enabled, anonId: anonId, referrer: referrer, track: track, uuid: uuid };
})();
