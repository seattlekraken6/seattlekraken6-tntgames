#!/usr/bin/env node
/*
  TNTgames build
  --------------
  Vercel runs this on every deploy (see vercel.json). It reads games.js and writes the
  finished website into the "dist" folder:

    dist/index.html            homepage, with every game already in the page
    dist/play/<slug>.html      one page per game, served at /play/<slug>
    dist/sitemap.xml           list of pages for Google (made from games.js automatically)
    dist/robots.txt            tells search engines where the sitemap is
    dist/ads.txt               lists your Google AdSense account (once ADSENSE_CLIENT is set)
    ...plus every other file in the repo (styles, scripts, images)

  Writing the games into the HTML means search engines see them without running
  JavaScript, and each game gets its own title, description and share image.

  You don't need to edit this file to add a game: edit games.js.
  If something in games.js is wrong, the build stops with a message saying what to fix,
  and Vercel keeps the last working version of the site online.

  To try it on your own computer: run "node build.js", then open the dist folder.
*/

"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

// The site's main address. Visitors to tntgames.fun are sent here by Vercel.
const SITE = "https://www.tntgames.fun";
const SITE_NAME = "TNTgames";

const ROOT = __dirname;
const OUT = path.join(ROOT, "dist");

// Files and folders that are part of the build itself and don't get copied to the site.
const NOT_COPIED = new Set([
  "dist", "node_modules", ".git", ".github", ".vercel",
  "api", "supabase",                       // server code and database setup: never public
  "build.js", "index.html", "play.html", "vercel.json", "config.js", "tnt-bridge.js",
  "README.md", "package.json", "package-lock.json", ".gitignore", ".vercelignore", ".DS_Store"
]);

// Other pages that get the shared pieces (sign-in library, footer game links) filled in.
const PAGES = ["feedback.html", "privacy.html", "admin.html", "about.html"];
PAGES.forEach((p) => NOT_COPIED.add(p));

// ---------------------------------------------------------------------------
// Stats are switched on when the database settings are added in Vercel
// (Project -> Settings -> Environment Variables). See README.md.

const statsOn = !!(process.env.SUPABASE_URL && (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY));

// Ads are switched on by adding ADSENSE_CLIENT (your AdSense publisher id, "ca-pub-..." or
// "pub-...") in Vercel. ADSENSE_TEST=on shows Google's test ads instead of real ones.
const adClientRaw = String(process.env.ADSENSE_CLIENT || "").trim();
const adPub = (adClientRaw.match(/^(?:ca-)?(pub-\d{10,20})$/) || [])[1] || "";
const ads = adPub ? { client: "ca-" + adPub, test: /^(on|1|true|yes)$/i.test(String(process.env.ADSENSE_TEST || "")) } : null;

function fail(message) {
  console.error("\nBuild stopped: " + message + "\n");
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Load games.js and site.js the same way a browser does.

const sandbox = { window: {} };
vm.createContext(sandbox);
for (const file of ["games.js", "site.js"]) {
  try {
    vm.runInContext(fs.readFileSync(path.join(ROOT, file), "utf8"), sandbox, { filename: file });
  } catch (err) {
    fail(file + " has a mistake in it (" + err.message + "). Look for a missing comma, quote or bracket near where you last edited.");
  }
}
const T = sandbox.window.TNT;
const games = T.visibleGames();
const esc = T.escapeHTML;

if (!games.length) fail("games.js doesn't list any games.");

const seen = new Set();
for (const g of games) {
  const name = g.title || g.slug;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(g.slug)) {
    fail('the slug "' + g.slug + '" for ' + name + " can only use lowercase letters, numbers and dashes.");
  }
  if (seen.has(g.slug)) fail('two games use the slug "' + g.slug + '". Each game needs its own.');
  seen.add(g.slug);
  if (!g.title) fail('the game with slug "' + g.slug + '" needs a title.');
  if (g.local) {
    // The game's files live in this repo at g/<slug>/, with the game itself in g/<slug>/play.html.
    if (g.url) fail(name + ' has local: true, so leave out its url (the game is in this repo at g/' + g.slug + '/).');
    if (!fs.existsSync(path.join(ROOT, "g", g.slug, "play.html"))) fail(name + " has local: true, but g/" + g.slug + "/play.html is missing.");
    continue;
  }
  if (!/^https:\/\//.test(g.url)) fail(name + "'s url must start with https://");
  if (!/\/$/.test(g.url)) fail(name + "'s url must end with a slash, like https://my-game.vercel.app/");
}

if (adClientRaw && !adPub) {
  fail('ADSENSE_CLIENT in Vercel should look like "ca-pub-1234567890123456". It is "' + adClientRaw + '".');
}

// Each game is played from this site at /g/<slug>/play. vercel.json passes those addresses
// through to the game's own Vercel link, so every game needs two lines there.
{
  let rewrites = [];
  try { rewrites = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8")).rewrites || []; }
  catch (err) { fail("vercel.json has a mistake in it (" + err.message + ")."); }
  for (const g of games) {
    if (g.local) continue; // served straight from this repo's g/<slug>/ folder
    const need = [
      { source: "/g/" + g.slug + "/play", destination: g.url },
      { source: "/g/" + g.slug + "/:path*", destination: g.url + ":path*" }
    ];
    const missing = need.filter((n) => !rewrites.some((r) => r.source === n.source && r.destination === n.destination));
    if (missing.length) {
      fail("vercel.json needs these lines in its \"rewrites\" list so " + (g.title || g.slug) + " can be played on the site:\n\n" +
        missing.map((n) => "    " + JSON.stringify(n).replace(/,"/g, ', "').replace(/":/g, '": ')).join(",\n"));
    }
  }
}

// ---------------------------------------------------------------------------
// Small helpers

const abs = (p) => SITE + p;
const exists = (p) => fs.existsSync(path.join(ROOT, p));

function sentence(text) {
  const t = String(text || "").trim();
  if (!t) return "";
  return /[.!?]$/.test(t) ? t : t + ".";
}

// "a, b and c"
function joinAnd(list) {
  if (list.length <= 1) return list.join("");
  return list.slice(0, -1).join(", ") + " and " + list[list.length - 1];
}

function kindOf(game) {
  const genre = String(game.genre || game.category || "").toLowerCase().trim();
  return genre ? genre + " game" : "game";
}

function shareImage(game) {
  if (game && exists("og/" + game.slug + ".png")) return abs("/og/" + game.slug + ".png");
  if (exists("og/tntgames.png")) return abs("/og/tntgames.png");
  return "";
}

function jsonLd(data) {
  // "<" is escaped so text in games.js can never close the script tag early.
  return '<script type="application/ld+json">' + JSON.stringify(data).replace(/</g, "\\u003c") + "</script>";
}

function headHTML(page) {
  const lines = [
    "<title>" + esc(page.title) + "</title>",
    '<meta name="description" content="' + esc(page.description) + '">',
    '<link rel="canonical" href="' + esc(page.url) + '">',
    '<meta name="robots" content="index, follow, max-image-preview:large">',
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="' + SITE_NAME + '">',
    '<meta property="og:title" content="' + esc(page.shareTitle || page.title) + '">',
    '<meta property="og:description" content="' + esc(page.description) + '">',
    '<meta property="og:url" content="' + esc(page.url) + '">'
  ];
  if (page.image) {
    lines.push(
      '<meta property="og:image" content="' + esc(page.image) + '">',
      '<meta property="og:image:width" content="1200">',
      '<meta property="og:image:height" content="630">',
      '<meta property="og:image:alt" content="' + esc(page.imageAlt || page.title) + '">',
      '<meta name="twitter:card" content="summary_large_image">',
      '<meta name="twitter:image" content="' + esc(page.image) + '">'
    );
  }
  if (exists("apple-touch-icon.png")) lines.push('<link rel="apple-touch-icon" href="/apple-touch-icon.png">');
  lines.push(jsonLd(page.data));
  return lines.join("\n  ");
}

// Replaces each <!--@name-->...<!--/@name--> slot in a template.
// With "optional", slots that a page doesn't have are fine.
function fill(template, slots, fileName, optional) {
  const used = new Set();
  const html = template.replace(/<!--@([a-z-]+)-->[\s\S]*?<!--\/@\1-->/g, (match, name) => {
    if (!(name in slots)) fail(fileName + ' has a slot "' + name + '" that the build doesn\'t know how to fill.');
    used.add(name);
    return slots[name];
  });
  if (!optional) {
    for (const name of Object.keys(slots)) {
      if (!used.has(name)) fail(fileName + ' is missing its "' + name + '" slot. It may have been deleted by accident.');
    }
  }
  return html;
}

const organization = {
  "@type": "Organization",
  "@id": SITE + "/#organization",
  name: SITE_NAME,
  url: SITE + "/",
  ...(exists("icon-512.png") ? { logo: abs("/icon-512.png") } : {})
};

const footerGames =
  "<ul>" + games.map((g) => '<li><a href="' + T.playPath(g) + '">' + esc(g.title) + "</a></li>").join("") + "</ul>";

// ---------------------------------------------------------------------------
// Start from an empty dist folder and copy the plain files across.

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, "play"), { recursive: true });

for (const entry of fs.readdirSync(ROOT)) {
  if (NOT_COPIED.has(entry)) continue;
  fs.cpSync(path.join(ROOT, entry), path.join(OUT, entry), { recursive: true });
}

// ---------------------------------------------------------------------------
// Homepage

const categories = T.categoriesOf(games).filter((c) => c !== "All");
const categoryWords = categories.map((c, i) => (i === 0 ? c : c.toLowerCase()));
const someTitles = games.slice(0, 3).map((g) => g.title);
const titleList = games.length > 3 ? someTitles.join(", ") + " and more" : joinAnd(someTitles);

const homeDescription =
  "Play free online games on " + SITE_NAME + ", including " + titleList + ". No download or sign-up needed.";

const homeHTML = fill(fs.readFileSync(path.join(ROOT, "index.html"), "utf8"), {
  head: headHTML({
    title: SITE_NAME + " | Play free online games in your browser",
    shareTitle: SITE_NAME + ": free online games",
    description: homeDescription,
    url: SITE + "/",
    image: shareImage(null),
    imageAlt: SITE_NAME + " game library",
    data: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebSite",
          "@id": SITE + "/#website",
          name: SITE_NAME,
          alternateName: "TNT Games",
          url: SITE + "/",
          publisher: { "@id": organization["@id"] }
        },
        organization,
        {
          "@type": "ItemList",
          name: "Games on " + SITE_NAME,
          itemListElement: games.map((g, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: g.title,
            url: abs(T.playPath(g))
          }))
        }
      ]
    }
  }),
  intro:
    (categoryWords.length ? esc(joinAnd(categoryWords)) + " games, " : "Games, ") +
    "free to play right here. No downloads, no sign-up, just press Play.",
  featured: T.heroHTML(T.featuredGame(games)),
  chips: T.chipsHTML(T.categoriesOf(games), "All"),
  games: games.map(T.tileHTML).join("") + T.soonTileHTML,
  "footer-games": footerGames
}, "index.html");

fs.writeFileSync(path.join(OUT, "index.html"), homeHTML);

// ---------------------------------------------------------------------------
// One page per game

const playTemplate = fs.readFileSync(path.join(ROOT, "play.html"), "utf8");

for (const g of games) {
  const pageUrl = abs(T.playPath(g));
  const kind = kindOf(g);
  const description =
    g.seoDescription ||
    "Play " + g.title + ", a free online " + kind + ". " +
    sentence(g.tagline) + (g.tagline ? " " : "") + "No download or sign-up, just press Play.";
  const firstParagraph = String(g.description || g.tagline || "").split(/\n\s*\n/)[0].trim();
  const others = games.filter((o) => o.slug !== g.slug);

  const html = fill(playTemplate, {
    head: headHTML({
      title: g.title + " | Free online " + kind + " | " + SITE_NAME,
      shareTitle: g.title + ": play free on " + SITE_NAME,
      description: description,
      url: pageUrl,
      image: shareImage(g),
      imageAlt: g.title,
      data: {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "VideoGame",
            name: g.title,
            description: firstParagraph || description,
            url: pageUrl,
            ...(shareImage(g) ? { image: shareImage(g) } : {}),
            genre: g.genre || g.category,
            ...(g.tags && g.tags.length ? { keywords: g.tags.join(", ") } : {}),
            gamePlatform: "Web browser",
            applicationCategory: "Game",
            operatingSystem: "Any",
            inLanguage: "en",
            isAccessibleForFree: true,
            offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
            publisher: { "@id": organization["@id"] }
          },
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Games", item: SITE + "/" },
              { "@type": "ListItem", position: 2, name: g.title, item: pageUrl }
            ]
          },
          organization
        ]
      }
    }),
    "cover-art": T.artFor(g),
    "cover-note": g.devices ? "Play with: " + esc(g.devices) : "",
    title: esc(g.title),
    "newtab-open": '<a class="btn btn-ghost" id="newtab" href="' + T.playPath(g) + '?full=1" target="_blank" rel="noopener">',
    description: T.paragraphsHTML(g.description || g.tagline),
    devices: g.devices ? "Play with: " + esc(g.devices) + "." : "",
    controls: T.controlsHTML(g),
    "guide-open": g.guide && g.guide.length ? '<section class="panel guide" id="guide">' : '<section class="panel guide" id="guide" hidden>',
    "guide-title": "How to play " + esc(g.title),
    guide: T.guideHTML(g),
    "more-open": others.length ? '<section id="more">' : '<section id="more" hidden>',
    more: others.map(T.tileHTML).join(""),
    "footer-games": footerGames
  }, "play.html");

  fs.writeFileSync(path.join(OUT, "play", g.slug + ".html"), html);
}

// ---------------------------------------------------------------------------
// Other pages and the public settings file

// The About page lists every game with the first sentence of its description.
const aboutGames = games.map((g) => {
  const first = (String(g.description || "").match(/^[^.!?]*[.!?]/) || [g.tagline || ""])[0];
  return '\n        <li><a href="' + T.playPath(g) + '">' + esc(g.title) + "</a>: " + esc(first) + "</li>";
}).join("") + "\n      ";

for (const p of PAGES) {
  if (!exists(p)) continue;
  const html = fill(fs.readFileSync(path.join(ROOT, p), "utf8"), { "footer-games": footerGames, "about-games": aboutGames }, p, true);
  fs.writeFileSync(path.join(OUT, p), html);
}

fs.writeFileSync(
  path.join(OUT, "config.js"),
  "// Made by build.js. Public values only.\nwindow.TNT_CONFIG = " + JSON.stringify({ stats: statsOn, ads: ads }) + ";\n"
);

// ---------------------------------------------------------------------------
// Sitemap and robots.txt

const urls = [SITE + "/"].concat(games.map((g) => abs(T.playPath(g))), [abs("/about")]);
fs.writeFileSync(
  path.join(OUT, "sitemap.xml"),
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map((u) => "  <url><loc>" + esc(u) + "</loc></url>").join("\n") +
  "\n</urlset>\n"
);
fs.writeFileSync(path.join(OUT, "robots.txt"), "User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: " + SITE + "/sitemap.xml\n");

// ---------------------------------------------------------------------------
// AdSense: ads.txt, the tag on every page that tells Google the site is yours, and Google's ad
// script on the site's own pages (home, game pages, about...). With the script in place, the ads
// themselves are chosen and placed by "Auto ads" in your AdSense account. The games under /g/ and
// the dashboard don't get the script: the games load their own (in-game ads) through tnt-bridge.js.

if (ads) {
  fs.writeFileSync(path.join(OUT, "ads.txt"), "google.com, " + adPub + ", DIRECT, f08c47fec0942fa0\n");
  const tag = '<meta name="google-adsense-account" content="' + ads.client + '">';
  const loader = '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + ads.client + '" crossorigin="anonymous"></script>';
  (function walk(dir) {
    for (const f of fs.readdirSync(dir)) {
      const full = path.join(dir, f);
      if (fs.statSync(full).isDirectory()) walk(full);
      else if (f.endsWith(".html")) {
        let html = fs.readFileSync(full, "utf8");
        if (!html.includes("</head>")) continue;
        const rel = path.relative(OUT, full).split(path.sep).join("/");
        const sitePage = !/^g\//.test(rel) && !/^admin/.test(rel) && rel !== "404.html";
        let add = "";
        if (!html.includes("google-adsense-account")) add += "  " + tag + "\n";
        if (sitePage && !ads.test && !html.includes("adsbygoogle.js")) add += "  " + loader + "\n";
        if (add) fs.writeFileSync(full, html.replace("</head>", add + "</head>"));
      }
    }
  })(OUT);
}

console.log("Built " + SITE_NAME + ": homepage + " + games.length + " game pages -> dist/");
console.log(statsOn
  ? "Stats are on."
  : "Stats are off. Add SUPABASE_URL and SUPABASE_SECRET_KEY in Vercel to switch them on.");
console.log(ads
  ? "Ads are on (" + ads.client + (ads.test ? ", test ads" : "") + ")."
  : "Ads are off. Add ADSENSE_CLIENT in Vercel to switch them on.");
