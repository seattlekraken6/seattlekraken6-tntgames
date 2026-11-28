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
| `stats.js` | Anonymous page-view and play-time stats for the dashboard (no names or emails). |
| `feedback.js`, `feedback.html` | The feedback form (pop-up on every page, and its own page at `/feedback`). |
| `admin.html`, `admin.js` | Your password-protected dashboard at `/admin`. |
| `privacy.html` | The privacy page. |
| `tnt-bridge.js` | The piece each game includes so it can talk to the site (pausing and the in-game Feedback button). The original lives here; each game has a copy. |
| `api/` | Server code (runs on Vercel, never sent to browsers): sends feedback emails, records stats, serves the dashboard numbers. |
| `supabase/schema.sql` | Sets up the database. Run it once in Supabase. |

## Feedback emails and the dashboard

There are no player accounts. Players' game progress stays in their own browser.

These stay switched off until you add the settings below. Until then the site works the same,
and the feedback form says it isn't switched on yet.

- Feedback (from the button on each game page, the footer, `/feedback`, or the Feedback option
  inside each game) is emailed to michael.jose6@icloud.com and michaeljose2345@gmail.com and
  shown on the dashboard.
- `/admin` shows visitors, players, returning players, time played per game, top players,
  recent plays, devices, countries, where visitors came from, and feedback. Players appear as
  "Player 3F2A" (from a random id), never by name. It's protected by a password you choose.

### 1. Supabase (the database, free)
1. Make a project at [supabase.com](https://supabase.com).
2. **SQL Editor -> New query**: paste all of `supabase/schema.sql`, then **Run**.
3. **Project Settings -> API Keys**: copy the Project URL and a **secret** key (`sb_secret_...`).

### 2. Resend (sends the feedback emails, free)
1. Sign up at [resend.com](https://resend.com). **Domains -> Add domain** `tntgames.fun`.
2. Add the DNS records Resend shows on GoDaddy's DNS page for tntgames.fun (they don't touch
   the website's A and CNAME records), then click **Verify**.
3. **API Keys -> Create API key**.

### 3. Vercel settings
In the Vercel project: **Settings -> Environment Variables**, add:

| Name | Value |
|------|-------|
| `SUPABASE_URL` | the Supabase Project URL |
| `SUPABASE_SECRET_KEY` | the secret key (stays on the server, never in the site's files) |
| `RESEND_API_KEY` | the Resend API key |
| `ADMIN_PASSWORD` | a long password you make up, for the dashboard |

Optional: `FEEDBACK_TO` (comma-separated; defaults to your two addresses) and `FEEDBACK_FROM`
(default `TNTgames Feedback <feedback@tntgames.fun>`).

Then **Deployments -> ... -> Redeploy**, open `www.tntgames.fun/admin` and enter your password.

## Adding a new game

1. Deploy the game to Vercel like your other games and copy its link.
2. Open `games.js` on GitHub and click the pencil icon to edit it.
3. Copy one of the game blocks, paste it at the end of the list, and change the values.
   The comments at the top of the file explain each one. Write a good `description`
   (3 to 6 sentences): it's the main text Google reads about the game.
4. Commit. Vercel rebuilds tntgames.fun by itself in about a minute, including the sitemap.
   For the in-game Feedback option, copy `tnt-bridge.js` into the game and follow the
   instructions at the top of that file.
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
