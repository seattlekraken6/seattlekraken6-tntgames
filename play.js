/* Game page: www.tntgames.fun/play/<slug>.
   The build (build.js) writes each game's page ahead of time, including its title and
   description; this script fills the same content in again and runs the game:

   - Play, Full screen and the full-window view (?full=1, used by "Open in new tab")
   - Play time: a "Save your progress" sign-in prompt after 20 minutes or halfway through a
     season, and a required sign-in after an hour (only once accounts are switched on)
   - Talking to the game (tnt-bridge.js inside each game): pause/resume, season progress,
     cloud saves for signed-in players, and the in-game feedback button
   - Play-time stats for the owner dashboard */

(function () {
  var T = window.TNT;
  var games = T.visibleGames();

  var match = location.pathname.match(/^\/play\/([^\/]+)\/?$/);
  var slug = match ? decodeURIComponent(match[1]) : new URLSearchParams(location.search).get("g");
  var game = games.filter(function (g) { return g.slug === slug; })[0];

  var main = document.getElementById("main");

  if (!game) {
    document.title = "Game not found | TNTgames";
    main.innerHTML =
      '<section class="missing">' +
      '<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false">' +
      '<path d="M26 9 C 28 4, 33 6.5, 34.5 3" fill="none" stroke="#c9b48c" stroke-width="2" stroke-linecap="round"/>' +
      '<rect x="2" y="9" width="31" height="29" rx="7" fill="#e8322b"/>' +
      '<rect x="2" y="19.5" width="31" height="9" fill="#ffffff"/></svg>' +
      "<h1>We couldn't find that game</h1>" +
      "<p>The link might have a typo, or the game may have moved. Pick something from the full list instead.</p>" +
      '<a class="btn" href="/">See all games</a>' +
      "</section>";
    return;
  }

  var C = window.TNT_CONFIG || {};
  var acct = window.TNTAccount || {
    enabled: false, client: null, referrer: "",
    user: function () { return null; }, onChange: function () {}, track: function () {},
    openSignIn: function () { return false; }, isSignInOpen: function () { return false; },
    uuid: function () { return String(Date.now()); }
  };
  var feedback = window.TNTFeedback;
  var gameOrigin = new URL(game.url).origin;
  var pagePath = T.playPath(game);
  var fullWindow = new URLSearchParams(location.search).has("full");

  document.getElementById("title").textContent = game.title;
  document.getElementById("cover-art").innerHTML = T.artFor(game);
  document.getElementById("cover-note").textContent = game.devices ? "Play with: " + game.devices : "";
  document.getElementById("description").innerHTML = T.paragraphsHTML(game.description || game.tagline);
  document.getElementById("devices").textContent = game.devices ? "Play with: " + game.devices + "." : "";
  document.getElementById("newtab").href = pagePath + "?full=1";
  document.getElementById("controls").innerHTML = T.controlsHTML(game);
  var fbButton = document.getElementById("feedback-btn");
  if (fbButton) fbButton.setAttribute("data-feedback", game.slug);

  var stage = document.getElementById("stage");
  var cover = document.getElementById("cover");
  var frame = null;

  // ---------------------------------------------------------------------------
  // Talking to the game

  // local: what the game told us about its saves on this device
  //   updatedAt: when the game last saved, syncedAt: the account save it last matched, hasData
  var bridge = { ready: false, local: null, syncing: false, synced: false };

  function post(msg) {
    if (!frame || !frame.contentWindow || !bridge.ready) return;
    frame.contentWindow.postMessage(Object.assign({ tnt: 1 }, msg), gameOrigin);
  }

  function time(iso) { return iso ? new Date(iso).getTime() : 0; }

  // Works out whether this device's save or the account's save is the one to keep.
  //   Only this device changed since the last sync  -> back it up to the account.
  //   Only the account changed (another device)     -> load it here.
  //   Both changed, or never synced and both exist  -> ask the player.
  // The game only starts backing up its saves once we've settled which save to keep.
  function resolve(action, cloud) {
    if (action === "load") { post({ type: "load", cloud: cloud }); return; } // the game reloads from it
    post({ type: "account", signedIn: true });
    if (action === "upload") post({ type: "upload" });
    if (action === "same") post({ type: "synced", updatedAt: cloud.updatedAt });
  }

  // Asks the game for the latest about its saves on this device (it may have saved a moment ago).
  var localAsks = {}, askId = 0;
  function askLocal() {
    return new Promise(function (resolveAsk) {
      var id = ++askId;
      var timer = setTimeout(function () { delete localAsks[id]; resolveAsk(bridge.local); }, 3000);
      localAsks[id] = function (local) { clearTimeout(timer); delete localAsks[id]; resolveAsk(local); };
      post({ type: "ask-local", id: id });
    });
  }

  function sync() {
    var user = acct.user();
    if (!user) { post({ type: "account", signedIn: false }); return; }
    if (!acct.client || !bridge.ready || bridge.syncing || bridge.synced) return;
    bridge.syncing = true;
    askLocal().then(function () {
      return acct.client.from("saves").select("data, updated_at").eq("game", game.slug).maybeSingle();
    }).then(function (r) {
      bridge.syncing = false;
      if (r.error) { console.warn("TNTgames: couldn't check your cloud save:", r.error.message); return; }
      var cloud = r.data ? { data: r.data.data, updatedAt: r.data.updated_at } : null;
      var local = bridge.local || { hasData: false };
      bridge.synced = true;
      if (!cloud) return resolve(local.hasData ? "upload" : "none");
      if (!local.hasData) return resolve("load", cloud);
      var cloudChanged = !local.syncedAt || time(cloud.updatedAt) !== time(local.syncedAt);
      var localChanged = !local.syncedAt || time(local.updatedAt) > time(local.syncedAt);
      if (time(local.updatedAt) === time(cloud.updatedAt)) return resolve("same", cloud);
      if (!cloudChanged && !localChanged) return resolve("none");
      if (!cloudChanged) return resolve("upload");
      if (!localChanged) return resolve("load", cloud);
      chooseSave(local, cloud);
    }, function () { bridge.syncing = false; });
  }

  function ago(iso) {
    if (!iso) return "earlier";
    var s = (Date.now() - time(iso)) / 1000;
    if (s < 90) return "just now";
    if (s < 3600) return Math.round(s / 60) + " minutes ago";
    if (s < 86400) return Math.round(s / 3600) + " hours ago";
    return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }

  function chooseSave(local, cloud) {
    post({ type: "pause" });
    var wrap = document.createElement("div");
    wrap.className = "tnt-modal";
    wrap.innerHTML =
      '<div class="tnt-modal-card" role="dialog" aria-modal="true" aria-labelledby="tnt-choose-title">' +
      '<h2 id="tnt-choose-title">Which progress do you want to keep?</h2>' +
      "<p>You have " + T.escapeHTML(game.title) + " progress on this device and a different save in your account. The one you don't pick will be replaced.</p>" +
      '<div class="tnt-choices">' +
      '<button class="tnt-choice" type="button" data-keep="cloud"><b>Use my account\'s save</b><span>Saved ' + T.escapeHTML(ago(cloud.updatedAt)) + "</span></button>" +
      '<button class="tnt-choice" type="button" data-keep="local"><b>Keep this device\'s progress</b><span>Played ' + T.escapeHTML(ago(local.updatedAt)) + "</span></button>" +
      "</div></div>";
    wrap.addEventListener("click", function (e) {
      var b = e.target.closest("[data-keep]");
      if (!b) return;
      var keep = b.getAttribute("data-keep");
      wrap.remove();
      document.documentElement.classList.remove("tnt-modal-open");
      post({ type: "resume" });
      resolve(keep === "cloud" ? "load" : "upload", cloud);
      if (frame) frame.focus();
    });
    document.body.appendChild(wrap);
    document.documentElement.classList.add("tnt-modal-open");
    wrap.querySelector(".tnt-choice").focus();
  }

  var pendingSave = null, saveTimer = null;
  function queueSave(m) {
    if (!m.data || typeof m.data !== "object") return;
    bridge.local = { updatedAt: m.updatedAt, syncedAt: bridge.local && bridge.local.syncedAt, hasData: Object.keys(m.data).length > 0 };
    if (!acct.user() || !acct.client) return;
    pendingSave = { data: m.data, updatedAt: m.updatedAt };
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSave, 1500);
  }
  function flushSave() {
    clearTimeout(saveTimer);
    var s = pendingSave, user = acct.user();
    pendingSave = null;
    if (!s || !user) return;
    if (JSON.stringify(s.data).length > 3000000) { console.warn("TNTgames: this save is too big to back up."); return; }
    var updatedAt = s.updatedAt || new Date().toISOString();
    acct.client.from("saves").upsert({ user_id: user.id, game: game.slug, data: s.data, updated_at: updatedAt })
      .then(function (r) {
        if (r.error) { console.warn("TNTgames: cloud save failed:", r.error.message); return; }
        if (bridge.local) bridge.local.syncedAt = updatedAt;
        post({ type: "synced", updatedAt: updatedAt });
      });
  }

  window.addEventListener("message", function (e) {
    if (!frame || e.source !== frame.contentWindow || e.origin !== gameOrigin) return;
    var m = e.data;
    if (!m || m.tnt !== 1) return;
    if (m.type === "hello") {
      bridge.ready = true;
      bridge.synced = false;
      bridge.local = m.local || null;
      sync();
      if (prompt) post({ type: "pause" });
    } else if (m.type === "local") {
      if (m.local) bridge.local = m.local;
      if (m.reply && localAsks[m.reply]) localAsks[m.reply](m.local);
    } else if (m.type === "save") {
      queueSave(m);
    } else if (m.type === "season") {
      onSeason(Number(m.done), Number(m.total));
    } else if (m.type === "feedback" && feedback) {
      post({ type: "pause" });
      feedback.open({ game: game.slug, onClose: function () { post({ type: "resume" }); if (frame) frame.focus(); } });
    }
  });

  acct.onChange(function (user) {
    bridge.synced = false;
    if (bridge.ready) sync();
  });

  // ---------------------------------------------------------------------------
  // Play time and sign-in prompts

  var SOFT = (Number(C.softPromptMinutes) || 20) * 60;
  var REQUIRED = (Number(C.requiredMinutes) || 60) * 60;
  var HALF = Number(C.halfSeason) || 0.5;
  var PT_KEY = "tnt.playtime";

  // Play time is shared by every tab and game on this device, so each change re-reads the
  // stored value first instead of writing over it.
  function loadPt() {
    try {
      var v = JSON.parse(localStorage.getItem(PT_KEY) || "null");
      if (v && typeof v.seconds === "number") { v.half = v.half || {}; return v; }
    } catch (e) { /* ignore */ }
    return pt || { seconds: 0, softAt: null, half: {} };
  }
  var pt = null;
  pt = loadPt();
  function updatePt(change) {
    pt = loadPt();
    change(pt);
    try { localStorage.setItem(PT_KEY, JSON.stringify(pt)); } catch (e) { /* ignore */ }
  }

  function needsAccount() { return acct.enabled && !acct.user(); }

  var prompt = null; // "soft" or "required" while a sign-in window is showing

  function showPrompt(kind, reason) {
    if (!needsAccount() || prompt) return;
    if (acct.isSignInOpen()) return;
    var copy = kind === "required"
      ? { title: "Sign in to keep playing", text: "You've played for an hour on TNTgames. Make a free account to keep going. It saves your progress, so you never lose a season." }
      : reason === "season"
        ? { title: "Halfway through the season", text: "Make a free account so this season is saved. Your progress will follow you to any device." }
        : { title: "Save your progress", text: "You've been playing for a while. Make a free account so your saves and seasons follow you to any device." };
    prompt = kind;
    post({ type: "pause" });
    var shown = acct.openSignIn({
      title: copy.title,
      text: copy.text,
      required: kind === "required",
      onClose: function () {
        prompt = null;
        post({ type: "resume" });
        if (frame) frame.focus();
      }
    });
    if (!shown) { prompt = null; post({ type: "resume" }); return; }
    if (kind === "soft") updatePt(function (p) { p.softAt = p.seconds; });
  }

  function checkTime() {
    if (!needsAccount() || prompt) return;
    pt = loadPt();
    if (pt.seconds >= REQUIRED) showPrompt("required");
    // The optional prompt skips the last 5 minutes before the required one, so they don't stack up.
    else if (pt.seconds >= SOFT && pt.seconds < REQUIRED - 300 && (pt.softAt == null || pt.seconds - pt.softAt >= SOFT)) showPrompt("soft", "time");
  }

  function onSeason(done, total) {
    if (!(total > 0) || !(done >= 0)) return;
    if (done / total < HALF) {
      if (loadPt().half[game.slug]) updatePt(function (p) { delete p.half[game.slug]; }); // a new season has started
      return;
    }
    if (loadPt().half[game.slug]) return;
    updatePt(function (p) { p.half[game.slug] = true; });
    showPrompt("soft", "season");
  }

  // ---------------------------------------------------------------------------
  // Play-time stats

  var session = null, sinceBeat = 0, last = Date.now();

  function beat(useBeacon) {
    if (!session) return;
    acct.track({ type: "play", sessionId: session.id, game: game.slug, seconds: Math.round(session.seconds), referrer: acct.referrer }, useBeacon);
  }

  setInterval(function () {
    var now = Date.now(), dt = Math.min(5, (now - last) / 1000);
    last = now;
    // Only count time while the game is open, visible and not covered by a window.
    if (!frame || document.hidden || prompt || (feedback && feedback.isOpen())) return;
    updatePt(function (p) { p.seconds += dt; });
    if (session) session.seconds += dt;
    sinceBeat += dt;
    if (sinceBeat >= 30) { sinceBeat = 0; beat(); }
    checkTime();
  }, 1000);

  function goodbye() { beat(true); if (pendingSave) flushSave(); }
  window.addEventListener("pagehide", goodbye);
  document.addEventListener("visibilitychange", function () { if (document.hidden) goodbye(); });

  // ---------------------------------------------------------------------------
  // Starting the game

  function start() {
    if (frame) return frame;
    frame = document.createElement("iframe");
    frame.src = game.url;
    frame.title = game.title;
    frame.setAttribute("allow", "fullscreen; autoplay; gamepad; accelerometer; gyroscope; screen-wake-lock");
    frame.setAttribute("allowfullscreen", "");
    frame.addEventListener("load", function () {
      try { frame.focus(); } catch (e) { /* ignore */ }
    });
    stage.appendChild(frame);
    if (cover) cover.remove();
    frame.focus();
    session = { id: acct.uuid(), seconds: 0 };
    beat();
    checkTime();
    return frame;
  }

  document.getElementById("play").addEventListener("click", start);

  document.getElementById("fullscreen").addEventListener("click", function () {
    var request = stage.requestFullscreen || stage.webkitRequestFullscreen;
    var supported = document.fullscreenEnabled || document.webkitFullscreenEnabled;
    if (request && supported) {
      start();
      var result = request.call(stage);
      if (result && result.then) {
        result.then(function () { frame.focus(); }).catch(function () { location.href = pagePath + "?full=1"; });
      }
    } else {
      // Phones that can't make part of a page full screen (like iPhone) get the full-window view.
      location.href = pagePath + "?full=1";
    }
  });

  // Full-window view: the game fills the browser window, still on tntgames.fun.
  if (fullWindow) {
    document.documentElement.classList.add("full-window");
    var exit = document.createElement("a");
    exit.className = "fw-exit";
    exit.href = pagePath;
    exit.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M15 18l-6-6 6-6"/></svg><span>TNTgames</span>';
    document.body.appendChild(exit);
    start();
  }

  // More games
  var others = games.filter(function (g) { return g.slug !== game.slug; });
  if (others.length) {
    document.getElementById("more-grid").innerHTML = others.map(T.tileHTML).join("");
    document.getElementById("more").hidden = false;
  }

  // For testing: lets a test page read the play clock.
  window.TNTPlay = { playtime: function () { return pt; }, prompt: function () { return prompt; } };
})();
