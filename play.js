/* Game page: www.tntgames.fun/play/<slug>.
   The build (build.js) writes each game's page ahead of time, including its title and
   description; this script fills the same content in again and runs the game:

   - Play, Full screen and the full-window view (?full=1, used by "Open in new tab")
   - Talking to the game (tnt-bridge.js inside each game): the in-game Feedback button opens
     the site's feedback form, and the game pauses while it's open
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

  var stats = window.TNTStats || { referrer: "", track: function () {}, uuid: function () { return String(Date.now()); } };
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

  var bridgeReady = false;

  function post(msg) {
    if (!frame || !frame.contentWindow || !bridgeReady) return;
    frame.contentWindow.postMessage(Object.assign({ tnt: 1 }, msg), gameOrigin);
  }

  function openFeedback() {
    if (!feedback) return;
    post({ type: "pause" });
    feedback.open({ game: game.slug, onClose: function () { post({ type: "resume" }); if (frame) frame.focus(); } });
  }

  window.addEventListener("message", function (e) {
    if (!frame || e.source !== frame.contentWindow || e.origin !== gameOrigin) return;
    var m = e.data;
    if (!m || m.tnt !== 1) return;
    if (m.type === "hello") {
      bridgeReady = true;
      post({ type: "ready" });
    } else if (m.type === "feedback") {
      openFeedback();
    }
  });

  // The page's own Feedback button also pauses the game while the form is open.
  if (fbButton) {
    fbButton.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      openFeedback();
    });
  }

  // ---------------------------------------------------------------------------
  // Play-time stats

  var session = null, sinceBeat = 0, last = Date.now();

  function beat(useBeacon) {
    if (!session) return;
    stats.track({ type: "play", sessionId: session.id, game: game.slug, seconds: Math.round(session.seconds), referrer: stats.referrer }, useBeacon);
  }

  setInterval(function () {
    var now = Date.now(), dt = Math.min(5, (now - last) / 1000);
    last = now;
    // Only count time while the game is open, visible and not covered by the feedback form.
    if (!session || document.hidden || (feedback && feedback.isOpen())) return;
    session.seconds += dt;
    sinceBeat += dt;
    if (sinceBeat >= 30) { sinceBeat = 0; beat(); }
  }, 1000);

  window.addEventListener("pagehide", function () { beat(true); });
  document.addEventListener("visibilitychange", function () { if (document.hidden) beat(true); });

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
    session = { id: stats.uuid(), seconds: 0 };
    beat();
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
})();
