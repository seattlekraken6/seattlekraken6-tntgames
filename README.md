# TNTgames

The website for **tntgames.fun**: a homepage that lists your games and a play page for each one.
Each game still lives at its own Vercel link. This site shows it inside a TNTgames page, so
players never leave tntgames.fun.

## What's in this folder

| File | What it does |
|------|--------------|
| `games.js` | **The list of games.** This is the only file you edit to add or change a game. |
| `index.html`, `home.js` | The homepage: featured game, category buttons, search and the game grid. |
| `play.html`, `play.js` | The game page at `tntgames.fun/play/<game-name>`. |
| `site.js` | The tile pictures and shared code used by both pages. |
| `styles.css` | Colors, fonts and layout. |
| `404.html` | Shown when someone opens a link that doesn't exist. |
| `vercel.json` | Tells Vercel that `/play/anything` should open the game page. |
| `favicon.svg` | The little TNT crate icon in the browser tab. |
| `robots.txt`, `sitemap.xml` | Help Google find and list your games. |

## 1. Put it on GitHub

1. On github.com, click **New repository**, name it `tntgames`, and create it.
2. On the new repo's page, click **uploading an existing file**.
3. Unzip the download, open the `tntgames` folder, select **everything inside it**, and drag it
   onto the GitHub page. `index.html` must be at the top level of the repo, not inside a folder.
4. Click **Commit changes**.

## 2. Put it on Vercel

1. In Vercel, click **Add New → Project** and import the `tntgames` repo.
2. Leave **Framework Preset** as **Other**. Don't add a build command.
3. Click **Deploy**, then open the `.vercel.app` link to check the site.

## 3. Connect tntgames.fun (GoDaddy)

1. In the Vercel project, go to **Settings → Domains**, add `tntgames.fun`, and accept adding
   `www.tntgames.fun` too.
2. In GoDaddy, open tntgames.fun's **DNS** page.
3. Set the **A** record named `@` to the IP shown in Vercel (usually `76.76.21.21`).
   Delete any other `@` A records and any `@` AAAA records.
4. Set the **CNAME** named `www` to the target shown on Vercel's `www` card.
5. Remove any GoDaddy **Forwarding** on the domain.
6. Wait for Vercel to show **Valid Configuration**. That takes minutes to a few hours.

## Adding a new game

1. Deploy the game to Vercel like your other games and copy its link.
2. Open `games.js` on GitHub and click the pencil icon to edit it.
3. Copy one of the game blocks, paste it at the end of the list, and change the values.
   The comments at the top of the file explain each one.
4. Commit. Vercel updates tntgames.fun by itself in about a minute.
5. Add the new game's link to `sitemap.xml` so Google can find it.

## Good to know

- **Saved progress:** browsers keep a game's saves separate when it's played inside another site.
  Progress saved while playing on tntgames.fun won't show up when you open the game's own
  `.vercel.app` link, and the other way around.
- **Phones:** iPhones can't make part of a page full screen, so the Full screen button opens the
  game on its own there.
- **Fonts:** the site uses Geist, a free font loaded from Google Fonts.
