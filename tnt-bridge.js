/*
  TNTgames bridge
  ---------------
  Connects this game to www.tntgames.fun when it's played there (inside the site's game frame).
  Played on its own, the game works as usual: the Feedback button opens tntgames.fun/feedback
  and there are no ads.

  Set up once:
    TNTBridge.init({ game: "retro-rink" });

  Then the game can call:
    TNTBridge.feedback()            opens the site's feedback form (the game is paused while it's open)
    TNTBridge.on("pause", fn)       the site asks the game to pause (a window opened over it)
    TNTBridge.on("resume", fn)      the window closed
    TNTBridge.season(done, total)   reports season progress (e.g. 9 of 17 weeks); the site may use it for stats
    TNTBridge.embedded              true when the game is running inside tntgames.fun

  Ads (Google's H5 Games Ads). They only run on tntgames.fun once the site switches them on;
  everywhere else these calls just carry on straight away:
    TNTBridge.adBreak(name, done)   a natural break (game over, between periods). Shows an ad if
                                    Google has one ready, then calls done(). Always calls done().
    TNTBridge.rewarded(name, onReward, done)
                                    the player chose "watch an ad for a reward". onReward() runs only
                                    if they watched it; done(result) always runs, with result
                                    "viewed", "dismissed" or "unavailable".
    TNTBridge.ads                   true when ads are switched on (show reward buttons only then)
    TNTBridge.on("adstart", fn)     an ad is about to show: mute the game's sound
    TNTBridge.on("adend", fn)       the ad finished: sound back on
    TNTBridge.on("ads", fn)         ads were just switched on (redraw a menu to show reward buttons)

  The game's saves stay in the player's own browser, as before.
  This file is the same in every TNTgames game. The original lives in the tntgames repo.
*/

(function () {
  var SITE = "https://www.tntgames.fun";
  var PORTALS = [
    /^https:\/\/(www\.)?tntgames\.fun$/,
    /^https:\/\/seattlekraken6-tntgames(-[a-z0-9-]+)?\.vercel\.app$/,
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/
  ];

  var embedded = false;
  try { embedded = window.parent !== window; } catch (e) { embedded = true; }

  var game = "";
  var portal = null; // the site's origin, once it has answered
  var handlers = { pause: [], resume: [], adstart: [], adend: [], ads: [] };

  function emit(type) {
    handlers[type].forEach(function (fn) { try { fn(); } catch (err) { console.error(err); } });
  }

  function send(msg) {
    if (!embedded) return;
    msg.tnt = 1;
    try { window.parent.postMessage(msg, portal || "*"); } catch (e) { /* ignore */ }
  }

  // ---------------------------------------------------------------------------
  // Ads

  var adsState = "off"; // off | loading | on | failed

  function startAds(cfg) {
    if (adsState !== "off" || !cfg || !/^ca-pub-\d{10,20}$/.test(cfg.client || "")) return;
    adsState = "loading";
    window.adsbygoogle = window.adsbygoogle || [];
    window.adBreak = window.adConfig = function (o) { window.adsbygoogle.push(o); };
    var s = document.createElement("script");
    s.async = true;
    s.crossOrigin = "anonymous";
    s.setAttribute("data-ad-client", cfg.client);
    s.setAttribute("data-ad-frequency-hint", "60s");
    if (cfg.test) s.setAttribute("data-adbreak-test", "on");
    s.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + encodeURIComponent(cfg.client);
    // An ad blocker stops the script loading; then the game runs without ads.
    s.onerror = function () { adsState = "failed"; api.ads = false; };
    s.onload = function () {
      if (adsState !== "loading") return;
      adsState = "on";
      api.ads = true;
      window.adConfig({ preloadAdBreaks: "on", sound: "on" });
      emit("ads");
    };
    document.head.appendChild(s);
  }

  // Runs one H5 Games Ads placement and always finishes with done(status).
  function placement(o, done) {
    var finished = false, showing = false;
    function finish(status) {
      if (finished) return;
      finished = true;
      if (showing) { showing = false; emit("adend"); }
      done(status);
    }
    if (adsState !== "on") { setTimeout(function () { finish("off"); }, 0); return; }
    var started = false;
    o.beforeAd = function () { started = showing = true; emit("adstart"); };
    o.afterAd = function () {
      if (showing) { showing = false; emit("adend"); }
      setTimeout(function () { finish("viewed"); }, 1500); // in case Google doesn't report back
    };
    if (o.beforeReward) {
      var show = o.beforeReward;
      o.beforeReward = function (showAdFn) { started = true; show(showAdFn); };
    }
    o.adBreakDone = function (info) { finish((info && info.breakStatus) || "other"); };
    // Google answers quickly when it has nothing to show. If it never answers (network
    // trouble), carry on rather than leave the player stuck; once an ad is up, give it time.
    setTimeout(function () { if (!started) finish("timeout"); }, 2500);
    setTimeout(function () { finish("timeout"); }, 120000);
    try { window.adBreak(o); } catch (e) { finish("error"); }
  }

  // ---------------------------------------------------------------------------

  window.addEventListener("message", function (e) {
    if (e.source !== window.parent || !PORTALS.some(function (re) { return re.test(e.origin); })) return;
    var m = e.data;
    if (!m || m.tnt !== 1) return;
    portal = e.origin;
    if (m.type === "pause" || m.type === "resume") {
      api.paused = m.type === "pause";
      emit(m.type);
    } else if (m.type === "ready" && m.ads) {
      startAds(m.ads);
    }
  });

  var api = {
    embedded: embedded,
    paused: false,
    ads: false,
    init: function (options) {
      game = String((options && options.game) || "");
      send({ type: "hello", game: game });
      return api;
    },
    on: function (event, fn) { if (handlers[event]) handlers[event].push(fn); return api; },
    season: function (done, total) {
      if (total > 0) send({ type: "season", done: Number(done) || 0, total: Number(total) });
    },
    feedback: function () {
      if (embedded && portal) send({ type: "feedback" });
      else window.open(SITE + "/feedback?game=" + encodeURIComponent(game), "_blank", "noopener");
    },
    adBreak: function (name, done) {
      placement({ type: "next", name: String(name || "break") }, function () { if (done) done(); });
    },
    rewarded: function (name, onReward, done) {
      var viewed = false;
      placement({
        type: "reward",
        name: String(name || "reward"),
        // The player already chose to watch by pressing the game's reward button.
        beforeReward: function (showAdFn) { showAdFn(); },
        adViewed: function () { viewed = true; try { if (onReward) onReward(); } catch (err) { console.error(err); } },
        adDismissed: function () {}
      }, function (status) {
        if (done) done(viewed ? "viewed" : status === "dismissed" ? "dismissed" : "unavailable");
      });
    }
  };

  window.TNTBridge = api;
})();
