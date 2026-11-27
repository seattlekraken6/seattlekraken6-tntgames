/* Homepage: featured banner, category filter, search and the game grid.
   The build (build.js) already writes this content into the page for search engines;
   this script draws the same thing again and makes search and the filters work. */

(function () {
  var T = window.TNT;
  var games = T.visibleGames();

  var state = { category: "All", query: "" };

  var featuredEl = document.getElementById("featured");
  var chipsEl = document.getElementById("chips");
  var gridEl = document.getElementById("games");
  var emptyEl = document.getElementById("empty");
  var emptyText = document.getElementById("empty-text");
  var searchEl = document.getElementById("search");
  var listTitle = document.getElementById("list-title");

  featuredEl.innerHTML = T.heroHTML(T.featuredGame(games));

  chipsEl.innerHTML = T.chipsHTML(T.categoriesOf(games), state.category);
  chipsEl.addEventListener("click", function (e) {
    var btn = e.target.closest(".chip");
    if (!btn) return;
    state.category = btn.getAttribute("data-category");
    render();
  });

  function matches(game) {
    if (state.category !== "All" && game.category !== state.category) return false;
    var q = state.query.trim().toLowerCase();
    if (!q) return true;
    var haystack = [game.title, game.category, game.genre, game.tagline].concat(game.tags || []).join(" ").toLowerCase();
    return haystack.indexOf(q) !== -1;
  }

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
    gridEl.innerHTML = list.map(T.tileHTML).join("") + (browsing ? T.soonTileHTML : "");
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
