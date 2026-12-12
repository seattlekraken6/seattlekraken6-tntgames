/* Shared pieces used by every page: tile pictures and the game tile. */

(function () {
  var racingTrack =
    "M-20 250 C 120 250, 140 60, 260 70 S 420 160, 440 60";

  var ART = {
    racing:
      '<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      '<rect width="400" height="300" fill="#14151B"/>' +
      '<g fill="none">' +
      '<path d="' + racingTrack + '" stroke="#FFFFFF" stroke-width="104"/>' +
      '<path d="' + racingTrack + '" stroke="#E8322B" stroke-width="104" stroke-dasharray="16 16"/>' +
      '<path d="' + racingTrack + '" stroke="#2C2E38" stroke-width="90"/>' +
      '<path d="' + racingTrack + '" stroke="#FFFFFF" stroke-opacity=".35" stroke-width="3" stroke-dasharray="18 22"/>' +
      "</g>" +
      '<g stroke="#FFFFFF" stroke-opacity=".5" stroke-width="3" stroke-linecap="round">' +
      '<line x1="58" y1="226" x2="94" y2="196"/><line x1="70" y1="246" x2="100" y2="220"/><line x1="44" y1="208" x2="70" y2="186"/>' +
      "</g>" +
      '<g transform="translate(128 156) rotate(-51) scale(1.15)">' +
      '<rect x="20" y="-21" width="14" height="9" rx="2" fill="#0A0A0D"/>' +
      '<rect x="20" y="12" width="14" height="9" rx="2" fill="#0A0A0D"/>' +
      '<rect x="-36" y="-22" width="17" height="10" rx="2" fill="#0A0A0D"/>' +
      '<rect x="-36" y="12" width="17" height="10" rx="2" fill="#0A0A0D"/>' +
      '<path d="M-38 -7 L30 -4 L46 0 L30 4 L-38 7 Z" fill="#E8322B"/>' +
      '<rect x="-24" y="-12" width="34" height="24" rx="7" fill="#E8322B"/>' +
      '<ellipse cx="-4" cy="0" rx="8" ry="5" fill="#14151B"/>' +
      '<path d="M4 -6 Q12 0 4 6" fill="none" stroke="#FFFFFF" stroke-width="2"/>' +
      '<rect x="38" y="-17" width="7" height="34" rx="2" fill="#FFC53D"/>' +
      '<rect x="-46" y="-15" width="8" height="30" rx="2" fill="#FFC53D"/>' +
      "</g></svg>",

    hockey:
      '<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      '<rect width="400" height="300" fill="#DCEBF8"/>' +
      '<rect x="-10" y="18" width="420" height="264" rx="90" fill="#F7FBFF" stroke="#9FB7CF" stroke-width="5"/>' +
      '<g fill="none" stroke="#C9DCEC" stroke-width="2" stroke-linecap="round">' +
      '<path d="M30 250 C 90 200, 150 230, 210 180"/><path d="M60 70 C 120 120, 170 80, 240 120"/><path d="M250 250 C 300 210, 330 240, 380 200"/>' +
      "</g>" +
      '<rect x="112" y="18" width="11" height="264" fill="#2D6BD8"/>' +
      '<rect x="277" y="18" width="11" height="264" fill="#2D6BD8"/>' +
      '<rect x="196" y="18" width="8" height="264" fill="#E8322B"/>' +
      '<circle cx="200" cy="150" r="54" fill="none" stroke="#2D6BD8" stroke-width="4"/>' +
      '<circle cx="200" cy="150" r="5" fill="#2D6BD8"/>' +
      '<circle cx="56" cy="92" r="34" fill="none" stroke="#E8322B" stroke-width="4"/>' +
      '<circle cx="344" cy="208" r="34" fill="none" stroke="#E8322B" stroke-width="4"/>' +
      '<g stroke="#8A9DB0" stroke-opacity=".7" stroke-width="3" stroke-linecap="round">' +
      '<line x1="110" y1="214" x2="140" y2="214"/><line x1="118" y1="226" x2="142" y2="224"/><line x1="122" y1="202" x2="144" y2="205"/>' +
      "</g>" +
      '<ellipse cx="166" cy="217" rx="17" ry="8" fill="#0E0E12"/>' +
      '<ellipse cx="166" cy="213" rx="17" ry="7" fill="#2A2A31"/>' +
      '<g stroke-linecap="round" fill="none">' +
      '<path d="M338 34 L236 186" stroke="#2A1E5C" stroke-width="11"/>' +
      '<path d="M236 186 Q228 204 194 206" stroke="#2A1E5C" stroke-width="13"/>' +
      '<path d="M300 90 L290 105" stroke="#FFC53D" stroke-width="11"/>' +
      "</g></svg>",

    football:
      '<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      '<rect width="400" height="300" fill="#2B8540"/>' +
      '<g fill="#319349"><rect x="0" y="0" width="40" height="300"/><rect x="80" y="0" width="40" height="300"/><rect x="160" y="0" width="40" height="300"/><rect x="240" y="0" width="40" height="300"/><rect x="320" y="0" width="40" height="300"/></g>' +
      '<rect x="360" y="0" width="40" height="300" fill="#E8322B"/>' +
      '<g stroke="#FFFFFF" stroke-opacity=".85" stroke-width="3">' +
      '<line x1="40" y1="0" x2="40" y2="300"/><line x1="80" y1="0" x2="80" y2="300"/><line x1="120" y1="0" x2="120" y2="300"/><line x1="160" y1="0" x2="160" y2="300"/><line x1="200" y1="0" x2="200" y2="300"/><line x1="240" y1="0" x2="240" y2="300"/><line x1="280" y1="0" x2="280" y2="300"/><line x1="320" y1="0" x2="320" y2="300"/><line x1="360" y1="0" x2="360" y2="300"/>' +
      "</g>" +
      '<g stroke="#FFFFFF" stroke-opacity=".6" stroke-width="2">' +
      '<line x1="50" y1="100" x2="50" y2="108"/><line x1="60" y1="100" x2="60" y2="108"/><line x1="70" y1="100" x2="70" y2="108"/><line x1="90" y1="100" x2="90" y2="108"/><line x1="100" y1="100" x2="100" y2="108"/><line x1="110" y1="100" x2="110" y2="108"/>' +
      '<line x1="130" y1="100" x2="130" y2="108"/><line x1="140" y1="100" x2="140" y2="108"/><line x1="150" y1="100" x2="150" y2="108"/><line x1="170" y1="100" x2="170" y2="108"/><line x1="180" y1="100" x2="180" y2="108"/><line x1="190" y1="100" x2="190" y2="108"/>' +
      '<line x1="210" y1="100" x2="210" y2="108"/><line x1="220" y1="100" x2="220" y2="108"/><line x1="230" y1="100" x2="230" y2="108"/><line x1="250" y1="100" x2="250" y2="108"/><line x1="260" y1="100" x2="260" y2="108"/><line x1="270" y1="100" x2="270" y2="108"/>' +
      '<line x1="290" y1="100" x2="290" y2="108"/><line x1="300" y1="100" x2="300" y2="108"/><line x1="310" y1="100" x2="310" y2="108"/><line x1="330" y1="100" x2="330" y2="108"/><line x1="340" y1="100" x2="340" y2="108"/><line x1="350" y1="100" x2="350" y2="108"/>' +
      "</g>" +
      '<path d="M58 246 Q190 -30 318 112" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-dasharray="10 10" stroke-linecap="round"/>' +
      '<g transform="translate(300 92) rotate(40)">' +
      '<ellipse rx="40" ry="24" fill="#8B4A23"/>' +
      '<path d="M-28 -16 Q-24 0 -28 16 M28 -16 Q24 0 28 16" stroke="#FFFFFF" stroke-width="4" fill="none"/>' +
      '<line x1="-14" y1="0" x2="14" y2="0" stroke="#FFFFFF" stroke-width="3"/>' +
      '<g stroke="#FFFFFF" stroke-width="3"><line x1="-9" y1="-5" x2="-9" y2="5"/><line x1="-3" y1="-5" x2="-3" y2="5"/><line x1="3" y1="-5" x2="3" y2="5"/><line x1="9" y1="-5" x2="9" y2="5"/></g>' +
      "</g></svg>",
    themepark:
      '<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      '<rect width="400" height="300" fill="#7FD3FF"/>' +
      '<g fill="#FFFFFF" fill-opacity=".9"><ellipse cx="70" cy="52" rx="48" ry="14"/><ellipse cx="330" cy="38" rx="40" ry="12"/></g>' +
      '<rect y="232" width="400" height="68" fill="#4FBF5B"/>' +
      '<g transform="translate(118 132)">' +
      '<path d="M-46 100 L0 0 L46 100" fill="none" stroke="#14151B" stroke-width="8" stroke-linejoin="round"/>' +
      '<circle r="86" fill="none" stroke="#E8322B" stroke-width="7"/>' +
      '<g stroke="#14151B" stroke-opacity=".55" stroke-width="3">' +
      '<line x1="-86" y1="0" x2="86" y2="0"/><line x1="0" y1="-86" x2="0" y2="86"/><line x1="-61" y1="-61" x2="61" y2="61"/><line x1="-61" y1="61" x2="61" y2="-61"/>' +
      '</g>' +
      '<g stroke="#14151B" stroke-width="3">' +
      '<rect x="-12" y="-98" width="24" height="18" rx="5" fill="#FFC53D"/><rect x="74" y="-9" width="24" height="18" rx="5" fill="#2D6BD8"/>' +
      '<rect x="-12" y="80" width="24" height="18" rx="5" fill="#FFC53D"/><rect x="-98" y="-9" width="24" height="18" rx="5" fill="#2D6BD8"/>' +
      '<rect x="49" y="-70" width="24" height="18" rx="5" fill="#FFFFFF"/><rect x="49" y="52" width="24" height="18" rx="5" fill="#E8322B"/>' +
      '<rect x="-73" y="52" width="24" height="18" rx="5" fill="#FFFFFF"/><rect x="-73" y="-70" width="24" height="18" rx="5" fill="#E8322B"/>' +
      '</g><circle r="11" fill="#FFC53D" stroke="#14151B" stroke-width="3"/></g>' +
      '<path d="M200 232 L200 150 M246 232 L246 92 M292 232 L292 150 M338 232 L338 120 M384 232 L384 176" stroke="#14151B" stroke-opacity=".35" stroke-width="5"/>' +
      '<path d="M182 160 C 214 150, 228 70, 252 84 S 276 168, 300 158 S 330 104, 350 118 S 378 186, 420 178" fill="none" stroke="#14151B" stroke-width="12" stroke-linecap="round"/>' +
      '<path d="M182 160 C 214 150, 228 70, 252 84 S 276 168, 300 158 S 330 104, 350 118 S 378 186, 420 178" fill="none" stroke="#E8322B" stroke-width="6" stroke-linecap="round"/>' +
      '<g transform="translate(236 92) rotate(-52)" stroke="#14151B" stroke-width="3"><rect x="-14" y="-10" width="26" height="15" rx="5" fill="#FFC53D"/><rect x="-44" y="-10" width="26" height="15" rx="5" fill="#2D6BD8"/></g>' +
      '<g transform="translate(330 232)"><path d="M-44 0 L-44 -40 L0 -70 L44 -40 L44 0 Z" fill="#FFFFFF" stroke="#14151B" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M-44 -40 L0 -70 L0 0 L-22 0 L-22 -55 Z" fill="#E8322B"/><path d="M-14 0 L-14 -22 Q0 -34 14 -22 L14 0 Z" fill="#14151B"/>' +
      '<line x1="0" y1="-70" x2="0" y2="-92" stroke="#14151B" stroke-width="3"/><path d="M0 -92 L20 -86 L0 -80 Z" fill="#FFC53D"/></g>' +
      "</svg>",

    basketball:
      '<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      '<rect width="400" height="300" fill="#C98D55"/>' +
      '<g fill="#B87D48"><rect y="20" width="400" height="10"/><rect y="60" width="400" height="10"/><rect y="100" width="400" height="10"/><rect y="140" width="400" height="10"/><rect y="180" width="400" height="10"/><rect y="220" width="400" height="10"/><rect y="260" width="400" height="10"/></g>' +
      '<rect x="0" y="95" width="120" height="110" fill="#E8322B"/>' +
      '<g fill="none" stroke="#FFFFFF" stroke-width="5"><path d="M0 30 L60 30 A150 150 0 0 1 60 270 L0 270"/><rect x="0" y="95" width="120" height="110"/><path d="M120 115 A35 35 0 0 1 120 185"/><line x1="300" y1="0" x2="300" y2="300"/><circle cx="300" cy="150" r="40"/></g>' +
      '<g transform="translate(250 120)"><circle r="54" fill="#F07A1E" stroke="#14151B" stroke-width="5"/>' +
      '<g fill="none" stroke="#14151B" stroke-width="5"><line x1="-54" y1="0" x2="54" y2="0"/><line x1="0" y1="-54" x2="0" y2="54"/><path d="M-38 -38 Q-12 0 -38 38"/><path d="M38 -38 Q12 0 38 38"/></g></g>' +
      '<g stroke="#FFFFFF" stroke-opacity=".8" stroke-width="5" stroke-linecap="round"><line x1="170" y1="190" x2="130" y2="230"/><line x1="195" y1="200" x2="165" y2="250"/></g>' +
      "</svg>",

    soccer:
      '<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      '<rect width="400" height="300" fill="#2E9E4F"/>' +
      '<g fill="#289046"><rect x="0" width="40" height="300"/><rect x="80" width="40" height="300"/><rect x="160" width="40" height="300"/><rect x="240" width="40" height="300"/><rect x="320" width="40" height="300"/></g>' +
      '<g fill="none" stroke="#FFFFFF" stroke-width="5"><line x1="200" y1="0" x2="200" y2="300"/><circle cx="200" cy="150" r="48"/><rect x="318" y="70" width="90" height="160"/><rect x="368" y="115" width="40" height="70"/></g>' +
      '<g stroke="#FFFFFF" stroke-opacity=".8" stroke-width="5" stroke-linecap="round"><line x1="88" y1="182" x2="38" y2="196"/><line x1="92" y1="208" x2="52" y2="228"/></g>' +
      '<g transform="translate(140 168)"><circle r="46" fill="#FFFFFF" stroke="#14151B" stroke-width="5"/>' +
      '<path d="M0 -15 L14 -5 L9 12 L-9 12 L-14 -5 Z" fill="#14151B"/>' +
      '<g stroke="#14151B" stroke-width="4" stroke-linecap="round"><line x1="0" y1="-15" x2="0" y2="-44"/><line x1="14" y1="-5" x2="42" y2="-15"/><line x1="9" y1="12" x2="26" y2="37"/><line x1="-9" y1="12" x2="-26" y2="37"/><line x1="-14" y1="-5" x2="-42" y2="-15"/></g></g>' +
      '<g transform="translate(330 40)"><line x1="0" y1="0" x2="0" y2="46" stroke="#14151B" stroke-width="3"/><path d="M0 0 L26 8 L0 16 Z" fill="#FFC53D"/></g>' +
      "</svg>",

    jets:
      '<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      '<rect width="400" height="300" fill="#2D6BD8"/>' +
      '<g fill="#FFFFFF" fill-opacity=".9"><ellipse cx="60" cy="262" rx="90" ry="26"/><ellipse cx="140" cy="276" rx="70" ry="22"/><ellipse cx="350" cy="250" rx="80" ry="22"/><ellipse cx="300" cy="44" rx="56" ry="14"/></g>' +
      '<g stroke="#FFFFFF" stroke-opacity=".8" stroke-width="5" stroke-linecap="round"><line x1="179" y1="110" x2="-32" y2="243"/><line x1="235" y1="198" x2="23" y2="331"/></g>' +
      '<g transform="translate(345 120)"><rect x="-24" y="-24" width="48" height="48" fill="none" stroke="#E8322B" stroke-width="4"/>' +
      '<path d="M0 -12 L4 2 L14 6 L4 6 L3 12 L-3 12 L-4 6 L-14 6 L-4 2 Z" fill="#14151B"/></g>' +
      '<g transform="translate(230 140) rotate(-32)">' +
      '<path d="M-50 -4 L-74 0 L-50 4 Z" fill="#FFC53D"/>' +
      '<path d="M20 -5 L-18 -52 L-34 -52 L-24 -5 Z" fill="#D9DEE3"/><path d="M20 5 L-18 52 L-34 52 L-24 5 Z" fill="#D9DEE3"/>' +
      '<rect x="-34" y="-55" width="16" height="6" fill="#E8322B"/><rect x="-34" y="49" width="16" height="6" fill="#E8322B"/>' +
      '<path d="M-32 -6 L-52 -24 L-60 -24 L-50 -6 Z" fill="#D9DEE3"/><path d="M-32 6 L-52 24 L-60 24 L-50 6 Z" fill="#D9DEE3"/>' +
      '<path d="M72 0 L42 -7 L-44 -8 L-52 -4 L-52 4 L-44 8 L42 7 Z" fill="#F2F4F6"/>' +
      '<ellipse cx="36" cy="0" rx="13" ry="4.5" fill="#14151B"/>' +
      '<path d="M-44 -8 L-52 -4 L-52 4 L-44 8 Z" fill="#E8322B"/>' +
      "</g></svg>"
  };

  function escapeHTML(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // A plain picture for games without built-in art: the game's first letter on a crate color.
  function fallbackArt(game) {
    var letter = escapeHTML((game.title || "?").charAt(0).toUpperCase());
    return (
      '<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      '<rect width="400" height="300" fill="#1F2230"/>' +
      '<rect x="145" y="95" width="110" height="110" rx="24" fill="#E8322B"/>' +
      '<text x="200" y="172" text-anchor="middle" font-family="Geist, Inter, Arial, sans-serif" font-weight="700" font-size="60" fill="#FFFFFF">' + letter + "</text></svg>"
    );
  }

  function artFor(game) {
    if (game.image) {
      return '<img src="' + escapeHTML(game.image) + '" alt="" loading="lazy">';
    }
    return ART[game.art] || fallbackArt(game);
  }

  function playPath(game) {
    return "/play/" + encodeURIComponent(game.slug);
  }

  function tileHTML(game) {
    return (
      '<a class="tile" href="' + playPath(game) + '">' +
      '<span class="tile-art">' + artFor(game) +
      (game.category ? '<span class="tile-badge">' + escapeHTML(game.category) + "</span>" : "") +
      "</span>" +
      '<span class="tile-info">' +
      '<span class="tile-title">' + escapeHTML(game.title) + "</span>" +
      '<span class="tile-meta">' + escapeHTML(game.tagline || "") + "</span>" +
      "</span></a>"
    );
  }

  function visibleGames() {
    return (window.TNT_GAMES || []).filter(function (g) {
      return g && g.slug && (g.url || g.local) && !g.hidden;
    });
  }

  function featuredGame(games) {
    return games.filter(function (g) { return g.featured; })[0] || games[0];
  }

  var playIcon =
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z"/></svg>';

  function heroHTML(game) {
    if (!game) return "";
    return (
      '<a class="hero" href="' + playPath(game) + '">' +
      '<div class="hero-art">' + artFor(game) + "</div>" +
      '<div class="hero-body">' +
      '<span class="badge">Featured</span>' +
      '<h2 class="hero-title">' + escapeHTML(game.title) + "</h2>" +
      '<p class="hero-text">' + escapeHTML(game.tagline || "") + "</p>" +
      '<span class="btn">' + playIcon + "Play now</span>" +
      "</div></a>"
    );
  }

  var soonTileHTML =
    '<div class="tile-soon">' +
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14"/></svg>' +
    "<strong>More games coming</strong>" +
    "<span>New games get added here, so check back soon.</span>" +
    "</div>";

  function categoriesOf(games) {
    var list = ["All"];
    games.forEach(function (g) {
      if (g.category && list.indexOf(g.category) === -1) list.push(g.category);
    });
    return list;
  }

  // Category filter buttons. Only shown when there are at least two categories.
  function chipsHTML(categories, current) {
    if (categories.length <= 2) return "";
    return categories
      .map(function (c) {
        return '<button class="chip" type="button" data-category="' + escapeHTML(c) + '" aria-pressed="' + (c === current) + '">' + escapeHTML(c) + "</button>";
      })
      .join(" ");
  }

  // Turns text into paragraphs; a blank line ("\n\n") starts a new one.
  function paragraphsHTML(text) {
    return String(text || "")
      .split(/\n\s*\n/)
      .map(function (p) { return p.trim(); })
      .filter(Boolean)
      .map(function (p) { return "<p>" + escapeHTML(p) + "</p>"; })
      .join("");
  }

  function controlsHTML(game) {
    var html = game.controls && game.controls.length
      ? '<dl class="controls">' +
        game.controls.map(function (pair) {
          return "<dt>" + escapeHTML(pair[0]) + "</dt><dd>" + escapeHTML(pair[1]) + "</dd>";
        }).join("") +
        "</dl>"
      : "<p>Press Play and the game shows you the controls before you start.</p>";
    return html + '<p class="devices">Click inside the game if the keys stop working. Use Full screen for the best view.</p>';
  }

  // Where the game itself is loaded from: this site, passed through to the game's Vercel link.
  function framePath(game) { return "/g/" + game.slug + "/play"; }

  // The longer how-to-play guide from games.js: [heading, text] pairs.
  function guideHTML(game) {
    return (game.guide || []).map(function (part) {
      return "<h3>" + escapeHTML(part[0]) + "</h3>" + paragraphsHTML(part[1]);
    }).join("");
  }

  window.TNT = {
    framePath: framePath,
    guideHTML: guideHTML,
    artFor: artFor,
    controlsHTML: controlsHTML,
    paragraphsHTML: paragraphsHTML,
    categoriesOf: categoriesOf,
    chipsHTML: chipsHTML,
    escapeHTML: escapeHTML,
    featuredGame: featuredGame,
    heroHTML: heroHTML,
    playPath: playPath,
    soonTileHTML: soonTileHTML,
    tileHTML: tileHTML,
    visibleGames: visibleGames
  };
})();
