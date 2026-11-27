# TNTgames

The website for **www.tntgames.fun**: a homepage that lists your games and a page for each one.
Each game still lives at its own Vercel link. This site shows it inside a TNTgames page, so
players never leave tntgames.fun.

## How it works

When you push to GitHub, Vercel runs `build.js`. It reads `games.js` and writes the finished
pages into a `dist` folder, which is what visitors (and Google) get. Every game ends up already
written into the HTML with its own title, description, share image and search-engine data,
and the sitemap is made for you.

If something in `games.js` is wrong, the build stops and Vercel keeps the last working version
of the site online. The error message in Vercel's deployment log says what to fix.

## What's in this folder

| File | What it does |
|------|--------------|
| `games.js` | **The list of games.** This is the only file you edit to add or change a game. |
| `build.js` | Turns `games.js` into the finished pages. Vercel runs it on every deploy. |
| `index.html` | Template for the homepage. The `<!--@name-->` markers are where the build fills things in. |
| `play.html` | Template for each game's page at `www.tntgames.fun/play/<game-name>`. |
| `home.js`, `play.js` | Search, filters and the Play / Full screen buttons. |
| `site.js` | Tile pictures and shared pieces used by the build and the pages. |
| `styles.css` | Colors, fonts and layout. |
| `404.html` | Shown when someone opens a link that doesn't exist. |
| `og/` | Share images (the picture shown when a link is posted). `og/<slug>.png` for each game, `og/tntgames.png` for the site. |
| `favicon.svg`, `apple-touch-icon.png`, `icon-512.png` | Browser tab, phone home-screen and Google logo icons. |
| `vercel.json` | Tells Vercel to run the build and serve clean links like `/play/retro-rink`. |

## Adding a new game

1. Deploy the game to Vercel like your other games and copy its link.
2. Open `games.js` on GitHub and click the pencil icon to edit it.
3. Copy one of the game blocks, paste it at the end of the list, and change the values.
   The comments at the top of the file explain each one. Write a good `description`
   (3 to 6 sentences): it's the main text Google reads about the game.
4. Commit. Vercel rebuilds tntgames.fun by itself in about a minute, including the sitemap.
5. Optional: add a 1200 × 630 picture at `og/<slug>.png` for when the game's link is shared.
   Without one, the site's own share image is used.

## Trying it on your own computer

You need [Node.js](https://nodejs.org). In this folder run `node build.js`, then serve the
`dist` folder, for example with `npx serve dist`.

## Good to know

- **Main address:** the site's official address is `https://www.tntgames.fun`. Visitors who type
  `tntgames.fun` get sent there. If you ever change that in Vercel, change `SITE` at the top of
  `build.js` to match.
- **Saved progress:** browsers keep a game's saves separate when it's played inside another site.
  Progress saved while playing on tntgames.fun won't show up when you open the game's own
  `.vercel.app` link, and the other way around.
- **Phones:** iPhones can't make part of a page full screen, so the Full screen button opens the
  game on its own there.
- **Fonts:** the site uses Geist, a free font loaded from Google Fonts.
