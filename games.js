/*
  TNTgames game list
  ------------------
  This is the only file you need to edit to add, change or remove a game.

  To add a game, copy one of the blocks below, paste it at the end of the list
  (inside the square brackets) and change the values:

    slug        Short name used in the link: tntgames.fun/play/<slug>
                Lowercase letters, numbers and dashes only.
    title       Name shown on the site.
    category    Used for the filter buttons on the homepage (e.g. "Racing", "Sports").
    genre       The kind of game in plain words, lowercase (e.g. "hockey", "racing", "puzzle").
                Google sees it in phrases like "free online hockey game", so pick the word
                people would search for.
    tags        Extra words people might search for.
    tagline     One short line shown on the game's tile and the featured banner.
    description A few sentences shown on the game's page. Longer is better for Google:
                aim for 3 to 6 sentences about what you do in the game and its modes.
                For more than one paragraph, leave a blank line between them ("\n\n").
    seoDescription  Optional. The short summary Google shows under the link (about 150
                characters). Leave it out and one is written from the genre and tagline.
    url         Where the game itself is hosted (its Vercel link).
    devices     What you can play it with.
    controls    List of [action, keys] pairs. Leave as [] if the game shows its own controls.
    art         Built-in tile picture: "racing", "hockey" or "football".
                Or remove "art" and set image: "/thumbs/my-game.png" to use your own picture
                (put the picture in a "thumbs" folder in the repo).
    featured    true = show it in the big banner at the top of the homepage.
    hidden      true = keep it in the list but don't show it on the site.
*/

window.TNT_GAMES = [
  {
    slug: "drive-to-survive",
    title: "Drive to Survive",
    category: "Racing",
    genre: "racing",
    tags: ["f1", "grand prix", "cars", "driving"],
    tagline: "Race a 24-race world championship",
    description:
      "Take on a 2026-style grid of 11 teams and 22 drivers across a 24-race calendar. Jump into a quick race, chase hot laps in time trial, run a whole championship, or build your own team in career mode. Manage your tyres, pit stops and Overtake Mode to get to the front.",
    url: "https://seattlekraken6-drive-to-survive-2ld.vercel.app/",
    devices: "Keyboard, game controller, or a phone turned sideways",
    controls: [
      ["Drive", "W A S D or arrow keys"],
      ["Boost and Overtake Mode", "Space (controller: RB)"],
      ["Change ERS mode", "Q (controller: LB)"],
      ["Pit stop", "P (controller: B)"],
      ["Change tyres", "T (controller: X)"],
      ["Switch camera", "C (controller: Y)"],
      ["Pause", "Esc (controller: Start)"]
    ],
    art: "racing",
    featured: true
  },
  {
    slug: "retro-rink",
    title: "Retro Rink",
    category: "Sports",
    genre: "hockey",
    tags: ["hockey", "nhl", "ice"],
    tagline: "Arcade hockey with real rosters",
    description:
      "Fast arcade hockey shown through a TV-style broadcast camera, with real rosters and player ratings. Play a single game, or take a team through a full franchise and build it into a champion.",
    url: "https://retro-rink.vercel.app/",
    devices: "Keyboard",
    controls: [],
    art: "hockey"
  },
  {
    slug: "city-gridiron",
    title: "City Gridiron",
    category: "Sports",
    genre: "football",
    tags: ["football", "nfl", "quarterback"],
    tagline: "3D football, city against city",
    description:
      "A 3D football game where every team plays for its city. Line up under center, find your receiver and lead your team down the field, then make trades and build a roster that can win it all.",
    url: "https://city-remix-bowl.vercel.app/",
    devices: "Mouse and keyboard",
    controls: [],
    art: "football"
  }
];
