/* Homepage: featured banner, category filter, search and the game grid. */

(function () {
  var T = window.TNT;
  var games = T.visibleGames();
  var esc = T.escapeHTML;

  var state = { category: "All", query: "" };

  var featuredEl = document.getElementById("featured");
  var chipsEl = document.getElementById("chips");
  var gridEl = document.getElementById("games");
  var emptyEl = document.getElementById("empty");
  var emptyText = document.getElementById("empty-text");
  var searchEl = document.getElementById("search");
  var listTitle = document.getElementById("list-title");

  // Featured banner
  var featured = games.filter(function (g) { return g.featured; })[0] || games[0];
  if (featured) {
    featuredEl.innerHTML =
      '<a class="hero" href="' + T.playPath(featured) + '">' +
      '<div class="hero-art">' + T.artFor(featured) + "</div>" +
      '<div class="hero-body">' +
      '<span class="badge">Featured</span>' +
      '<h1 class="hero-title">' + esc(featured.title) + "</h1>" +
      '<p class="hero-text">' + esc(featured.tagline || "") + "</p>" +
      '<span class="btn">' +
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z"/></svg>' +
      "Play now</span>" +
      "</div></a>";
  }

  // Category buttons
  var categories = ["All"];
  games.forEach(function (g) {
    if (g.category && categories.indexOf(g.category) === -1) categories.push(g.category);
  });
  if (categories.length > 2) {
    chipsEl.innerHTML = categories
      .map(function (c) {
        return '<button class="chip" type="button" data-category="' + esc(c) + '" aria-pressed="' + (c === "All") + '">' + esc(c) + "</button>";
      })
      .join(" ");
    chipsEl.addEventListener("click", function (e) {
      var btn = e.target.closest(".chip");
      if (!btn) return;
      state.category = btn.getAttribute("data-category");
      render();
    });
  }

  function matches(game) {
    if (state.category !== "All" && game.category !== state.category) return false;
    var q = state.query.trim().toLowerCase();
    if (!q) return true;
    var haystack = [game.title, game.category, game.tagline].concat(game.tags || []).join(" ").toLowerCase();
    return haystack.indexOf(q) !== -1;
  }

  var soonTile =
    '<div class="tile-soon">' +
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14"/></svg>' +
    "<strong>More games coming</strong>" +
    "<span>New games get added here, so check back soon.</span>" +
    "</div>";

  function render() {
    var list = games.filter(matches);

    Array.prototype.forEach.call(chipsEl.querySelectorAll(".chip"), function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-category") === state.category));
    });

    if (state.query.trim()) {
      listTitle.textContent = "Search results";
    } else {
      listTitle.textContent = state.category === "All" ? "All games" : state.category + " games";
    }

    var browsing = !state.query.trim() && state.category === "All";
    gridEl.innerHTML = list.map(T.tileHTML).join("") + (browsing ? soonTile : "");
    gridEl.hidden = list.length === 0;
    emptyEl.hidden = list.length !== 0;
    if (!list.length) {
      emptyText.textContent = state.query.trim()
        ? "No games match “" + state.query.trim() + "”. Try a different word."
        : "There are no games in this category yet.";
    }
  }

  searchEl.addEventListener("input", function () {
    state.query = searchEl.value;
    render();
  });

  document.getElementById("clear").addEventListener("click", function () {
    state.query = "";
    state.category = "All";
    searchEl.value = "";
    render();
    searchEl.focus();
  });

  // Press "/" anywhere to jump to the search box.
  document.addEventListener("keydown", function (e) {
    if (e.key === "/" && document.activeElement !== searchEl) {
      e.preventDefault();
      searchEl.focus();
    }
  });

  render();
})();
