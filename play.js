/* Game page: tntgames.fun/play/<slug> (or play.html?g=<slug>). */

(function () {
  var T = window.TNT;
  var esc = T.escapeHTML;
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

  document.title = game.title + " | Play free on TNTgames";
  var metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) metaDesc.setAttribute("content", game.tagline ? game.title + ": " + game.tagline + ". Play free on TNTgames." : "Play " + game.title + " free on TNTgames.");

  document.getElementById("title").textContent = game.title;
  document.getElementById("cover-art").innerHTML = T.artFor(game);
  document.getElementById("cover-note").textContent = game.devices ? "Play with: " + game.devices : "";
  document.getElementById("description").textContent = game.description || game.tagline || "";
  document.getElementById("devices").textContent = game.devices ? "Play with: " + game.devices + "." : "";
  document.getElementById("newtab").href = game.url;

  var controlsEl = document.getElementById("controls");
  if (game.controls && game.controls.length) {
    controlsEl.innerHTML =
      '<dl class="controls">' +
      game.controls.map(function (pair) {
        return "<dt>" + esc(pair[0]) + "</dt><dd>" + esc(pair[1]) + "</dd>";
      }).join("") +
      "</dl>";
  } else {
    controlsEl.innerHTML = "<p>Press Play and the game shows you the controls before you start.</p>";
  }
  var tip = document.createElement("p");
  tip.className = "devices";
  tip.textContent = "Click inside the game if the keys stop working. Use Full screen for the best view.";
  controlsEl.appendChild(tip);

  var stage = document.getElementById("stage");
  var cover = document.getElementById("cover");
  var frame = null;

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
    cover.remove();
    frame.focus();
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
        result.then(function () { frame.focus(); }).catch(function () {
          window.open(game.url, "_blank", "noopener");
        });
      }
    } else {
      // Phones that can't make part of a page full screen (like iPhone) open the game on its own.
      window.open(game.url, "_blank", "noopener");
    }
  });

  // More games
  var others = games.filter(function (g) { return g.slug !== game.slug; });
  if (others.length) {
    document.getElementById("more-grid").innerHTML = others.map(T.tileHTML).join("");
    document.getElementById("more").hidden = false;
  }
})();
