/*
  TNTgames game list
  ------------------
  This is the only file you need to edit to add, change or remove a game.

  To add a game, copy one of the blocks below, paste it at the end of the list
  (inside the square brackets) and change the values:

    slug        Short name used in the link: tntgames.fun/play/<slug>
                Lowercase letters, numbers and dashes only.
    formerSlugs Optional. Slugs the game used before a rename, so its old saves and stats
                still match. Add a redirect for the old link in vercel.json too.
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
    url         Where the game itself is hosted (its Vercel link, ending in "/").
                Players load it through tntgames.fun/g/<slug>/play, so vercel.json needs two
                lines for each game. If they're missing, the build says exactly what to add.
    local       Use local: true (instead of url) for a game whose files live in this repo, in
                the folder g/<slug>/ with the game itself at g/<slug>/play.html. It needs no
                Vercel project of its own and no lines in vercel.json.
    devices     What you can play it with.
    controls    List of [action, keys] pairs. Leave as [] if the game shows its own controls.
    guide       Optional. A longer how-to-play guide shown on the game's page, as
                [heading, text] pairs. Good for players and for Google.
    art         Built-in tile picture: "racing", "hockey", "football", "jets" or "themepark".
                Or remove "art" and set image: "/thumbs/my-game.png" to use your own picture
                (put the picture in a "thumbs" folder in the repo).
    featured    true = show it in the big banner at the top of the homepage.
    hidden      true = keep it in the list but don't show it on the site.
*/

window.TNT_GAMES = [
  {
    slug: "trackside",
    formerSlugs: ["drive-to-survive"], // its old name: old links redirect (vercel.json) and old stats still count
    title: "Trackside",
    category: "Racing",
    genre: "racing",
    tags: ["f1", "grand prix", "cars", "driving"],
    tagline: "Race a 10, 15 or 24-race championship",
    description:
      "Take on a 2026-style grid of 11 teams and 22 drivers across a 24-race calendar. Jump into a quick race, chase hot laps in time trial, run a championship of 10, 15 or all 24 races, or build your own team in career mode. Manage your tyres, pit stops and Overtake Mode to get to the front, and watch your pit crew jack the car up and swap all four tyres while your engineers look on from the pit wall.",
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
    guide: [
      ["Pick a mode",
        "Quick Race drops you into one Grand Prix at any of the 24 circuits, with your choice of driver, race length and AI difficulty. Time Trial is just you and the clock: chase a hot lap with no traffic. Championship runs a season of 10, 15 or all 24 races (you pick on the season screen before the first session) for one of the 22 drivers, with points after every race. My Team Career lets you design your own team, from its name and colours to its logo and livery, and build it up over several seasons."],
      ["Driving fast",
        "Brake in a straight line before the corner, turn in, then squeeze the throttle as the car straightens up. The assists in the race menu (braking assist, traction control, ABS and the racing line) make the car easier to handle while you learn. Turn them off once you're comfortable: you'll be quicker without them."],
      ["Energy and Overtake Mode",
        "Your car stores electrical energy. Press Q to switch between Harvest (saves energy), Balanced and Attack (spends it for more speed). Hold Space for a boost. Get within one second of the car ahead at the detection point and Overtake Mode switches on for the next lap, giving you extra speed down the straights to make the pass."],
      ["Tyres and pit stops",
        "Every Grand Prix needs one pit stop onto a different tyre compound. Softer tyres are faster but wear out sooner, so plan when to stop. Press T to choose the tyres you'll get, then P to come in: the limiter takes over in the pit lane, and your crew of mechanics is waiting at your box to change all four tyres in a couple of seconds. When the Safety Car comes out, your team will tell you it's a good time to pit."],
      ["My Team and leaderboards",
        "In My Team Career, race results earn research points (RP) to spend on car upgrades, and your upgrades and driver ratings carry into the next season. Quick Race also posts to online leaderboards for each circuit: fastest lap, most overtakes and biggest comeback."]
    ],
    art: "racing",
    featured: true
  },
  {
    slug: "retro-rink",
    title: "Retro Rink",
    category: "Sports",
    genre: "hockey",
    tags: ["hockey", "ice hockey", "arcade", "franchise"],
    tagline: "Arcade hockey, 32 cities",
    description:
      "Fast arcade hockey shown through a TV-style broadcast camera. Pick one of 32 city teams, each with a full roster of skaters and goalies, and play a quick game or take a team through a full franchise: trades, a 7-round draft, an AHL farm team, prospects, free agents and a run at the championship. Coach from the bench too: change lines on the fly, call a timeout to rest your top players and pull your goalie for an extra attacker late in the game.",
    url: "https://retro-rink.vercel.app/",
    devices: "Keyboard (on a phone you can run a franchise and sim games)",
    controls: [
      ["Skate", "W A S D or arrow keys"],
      ["Shoot, body check", "J or Space"],
      ["Pass, poke check, block", "K or Z"],
      ["Deke, grab", "L or X"],
      ["Switch player", "Q or C"],
      ["Hustle", "Shift"],
      ["Skill skating", "E or B"],
      ["Big hit", "U or O"],
      ["Drop the gloves", "F or V"],
      ["Change lines", "R or G"],
      ["Timeout", "T or Y"],
      ["Pull / return the goalie", "N or M"],
      ["Pause", "Esc or P"]
    ],
    guide: [
      ["Quick game or franchise",
        "A quick game is one game between any two teams, at Rookie, Pro or All-Star difficulty. In a franchise you pick a team and run it for as many seasons as you like: play each game on the ice or sim it, then make the moves that turn a team into a champion. You can change every key in Controls."],
      ["Scoring goals",
        "Hold Shift to hustle up the ice, then deke (L) to get past a defender. Shoot when you have a clear lane to the net. The game marks good one-timer chances with a green 1T tag: pass to that player and shoot as soon as the puck arrives. On defense, use poke checks and body checks to win the puck back, but checks from behind can draw a penalty."],
      ["Coaching from the bench",
        "Skaters tire as they play, so send out a fresh line with R (or from the pause menu, which also lets you pick a line). A player carrying the puck stays on until he gives it up. Each team has one timeout a game (T): it rests everyone and puts your top line out for the next faceoff. Trailing late? Press N to pull your goalie for an extra skater, but an empty net is easy to score into. The computer coaches the other bench the same way."],
      ["Coaching credits",
        "Wins earn coaching credits (CC), and wins you play on the ice pay double. Spend them on free agents, re-signing your stars, and three facilities: Training (players earn XP faster), Arena (more fans and more CC per win) and Scouting (better draft prospects)."],
      ["Players and X-Factors",
        "Players gain XP in games and level up, which raises their ratings. Every season they also grow or decline a little in the offseason. Some players have X-Factors: special abilities like Wheels for speed or Rocket for a booming shot. A player earns a new one the first time his overall reaches 85, 90 and 95."],
      ["AHL, prospects and trades",
        "Every team has an AHL affiliate and a prospect pool. Call AHL players up when they're ready and send struggling NHL players down; AHL players don't count toward the cap and keep developing. The draft runs 7 rounds, and drafted players join your prospect pool, where they grow fast for three seasons until you sign them. Trades can include any number of players from the NHL roster, the AHL and the prospect pool, and you can rename and renumber your own players."],
      ["Seasons and the playoffs",
        "The top eight teams in each conference make the playoffs. Then comes the offseason: re-sign players whose contracts are ending, draft prospects and sign free agents. Stay under the salary cap, or switch the cap off when you start a franchise. The Stats tab has full league stats, from +/- and power-play goals to faceoff percentage and time on ice."],
      ["Rivalry games",
        "Every team has one big rival, like Boston and Montreal, Edmonton and Calgary, or Seattle and Vancouver. When they meet, the two best players on each side get an extra X-Factor for that game, and the game opens with a rivalry banner. Rivalry games are marked on your franchise home screen."]
    ],
    art: "hockey"
  },
  {
    slug: "city-gridiron",
    title: "City Gridiron",
    category: "Sports",
    genre: "football",
    tags: ["football", "american football", "quarterback", "franchise"],
    tagline: "3D football, city against city",
    description:
      "A 3D football game where every team plays for its city. Line up under center, find your receiver and lead your team down the field, then make trades and build a roster that can win it all. Start a franchise with any of 32 teams, or begin as a high school senior and play your way to the pros. Every play card shows its routes, blocks and coverage zones, every division game is a rivalry game, and you can watch from five camera angles.",
    url: "https://city-remix-bowl.vercel.app/",
    devices: "Keyboard and mouse, or a phone or tablet",
    controls: [
      ["Snap the ball", "Space (or tap)"],
      ["Run", "W A S D or arrow keys (drag on a phone)"],
      ["Throw", "The receiver's number key (or tap him)"],
      ["Juke / spin", "Space / E or F"],
      ["Pitch the ball", "L"],
      ["Switch defender", "Q"],
      ["Timeout, hurry-up, spike", "T, H, K"],
      ["Replay", "R"],
      ["Change camera", "V"]
    ],
    guide: [
      ["Pick how to play",
        "Start a franchise with any of the 32 city teams, or begin as a high school senior: earn a scholarship, play college ball, then hear your name called at the Pro Draft. Prefer to skip ahead? Start as a first-year pro."],
      ["On offense",
        "The coach suggests plays for the situation, or open the full playbook, including trick plays like the flea flicker. Snap with Space, then each receiver shows his route in his own color and number: press the number to throw to him. With the ball, Space jukes and E or F spins. At the line you can audible to a new play or change one receiver's route."],
      ["On defense",
        "Pick a coverage, then control the player under the blue marker. Run into the ball carrier to tackle, press Space to dive at him, or press it as a pass arrives to knock it down. Q switches to the defender nearest the ball. Intercept a pass and you can run it back."],
      ["Clock and weather",
        "After a play that ends in bounds the clock keeps running, so call your next play quickly when time matters. Each team has three timeouts per half (T). Hurry-up (H) saves time between plays and a spike (K) stops the clock. Rain and snow make the ball harder to throw and hold, and wind moves passes and kicks."],
      ["Building your team",
        "Every game earns training points. Spend them to raise player ratings or sign free agents. Name up to four captains, who each play two points better, make trades and draft rookies. Star players have X-Factors: special abilities that switch on after a couple of good plays, shown by a gold ring."],
      ["Rivalry games",
        "Every team has one big rival, like Chicago and Green Bay, Dallas and Philadelphia, or San Francisco and Seattle. When they meet, the two best players on each side (not linemen or kickers) get an extra X-Factor that stays on all game. Rivalry games are marked on your schedule and in the pregame show."]
    ],
    art: "football"
  },
  {
    slug: "fighter-force",
    title: "Fighter Force",
    category: "Action",
    genre: "fighter jet",
    tags: ["planes", "jets", "dogfight", "air combat", "flight", "shooter", "aircraft carrier", "helicopter", "bomber", "b-52", "f-16"],
    tagline: "Fly real jets, attack helicopters and bombers",
    description:
      "Fly real aircraft through 46 missions in nine campaigns. Pick from 12 jets, from the F-5E and F-4E to the F-14D, F/A-18E, AV-8B, A-6E, F-15E, F-35 and F-22, and take them into dogfights, bomber intercepts, a canyon run under enemy radar and the fight against the Leviathan, a giant flying fortress. Launch from an aircraft carrier and land back on its deck: hold the air brake behind the ship and the autopilot lands you.\n\nThree more campaigns put you in other cockpits: hunt convoys and ships at treetop height in the AH-64D, raid an airfield and dash under the radar in the B-1B, and carpet-bomb and launch cruise missiles from the B-52H. Missions earn credits for jets, upgrades and paint jobs, and medals carry you up the ranks. New to flying? Flight School teaches the basics, and Instant Action throws endless waves of fighters at you.",
    seoDescription: "Free 3D air combat game: fly the F-16, F-22, AH-64D, B-1B and B-52 through 27 missions. Play in your browser.",
    local: true,
    devices: "Keyboard and mouse, game controller, or a phone or tablet",
    controls: [
      ["Fly", "W A S D or arrow keys (Q and E for rudder)"],
      ["Afterburner / air brake", "Shift / Z"],
      ["Guns", "Space or left mouse"],
      ["Fire missile, bomb or rockets", "F or right mouse"],
      ["Switch weapon", "R"],
      ["Countermeasures (flares + chaff)", "X"],
      ["Next target", "T or Tab"],
      ["Wingman orders", "1 attack, 2 cover me, 3 engage, 4 form up"],
      ["Camera / night vision", "C / N"],
      ["Pause", "Esc"]
    ],
    guide: [
      ["Pick how to play",
        "The fighter campaign has two theaters. Kestrel Valley is six missions over green valleys and mountains, ending in a duel with the ace Crimson 1. Win three missions there to open the Saffron Coast: desert canyons, open sea, a night attack and the Leviathan. Every mission has your wingman Viper 2 flying with you. Flight School walks you through flying and fighting step by step, and Instant Action is endless waves for a high score."],
      ["Helicopter and bomber campaigns",
        "Three campaigns of five missions each, all open from the start. The AH-64D hovers: stick forward to speed up, back to hover, Shift to climb and Z to descend. Below 40 meters enemy radars and guns cannot see it, so hide low and pop up to fire guided missiles (AGM). The B-1B and B-52H carry bombs and cruise missiles (CRUISE) that lock from 9.5 km and fly themselves to the target. Bombers have no guns, so Viper 2 deals with the fighters."],
      ["Locking on and firing",
        "Keep a target inside the big circle until its box turns solid red, then press F to fire a missile. Heat-seeking IR missiles lock fast at short range; radar missiles reach 7 km. For guns, put the small lead circle on the enemy and hold Space. Bombs drop where the amber bomb circle sits, and rockets fly to the small cross."],
      ["Staying alive",
        "When MISSILE flashes, the HUD tells you what is coming. Press X to drop countermeasures: flares and chaff go out together, so one press works against heat-seekers, radar missiles and SAMs, then turn hard across the missile's path. Hard turns pull G-forces: hold one too long and your vision grays out, so ease off before it goes black."],
      ["The carrier",
        "Saffron Coast missions fly from the carrier RESOLUTE. Hold the afterburner to launch. Landing is easy: fly toward the back of the ship and hold the air brake (Z), and the autopilot takes over and lands you. It also brings you in automatically when a mission sends you home. Hit the afterburner to wave off. If you land by hand, the deck catches you as long as you're roughly level. Landing mid-mission repairs and rearms your jet."],
      ["Credits, jets and medals",
        "Missions pay credits, with a bonus for a better grade. You start with the F-16C, F-15C and A-10C. Spend credits in the Hangar on the stealthy F-35A or the top-tier F-22A, on engine, armor, seeker and magazine upgrades, and on paint jobs. Your Pilot Record shows your rank, 17 medals to earn and your best Instant Action scores."]
    ],
    art: "jets"
  },
  {
    slug: "micromanager",
    title: "Micromanager",
    category: "Simulation",
    genre: "theme park",
    tags: ["amusement park", "tycoon", "roller coaster", "builder", "management", "kids", "idle", "monkey mart"],
    tagline: "Run your own theme park on foot",
    description:
      "Walk around your very own theme park and do every job yourself. Sell tickets at the gate, pick up the cash your rides make, carry popcorn and ice cream to the snack stands, fix rides when they break down and stand on the build spots to buy new rides. Open four themed lands, from Jungle Jamboree to the Space Station, and climb from an empty field to the busiest park in town.\n\nDesign your own roller coaster with hills, loops and giant drops, then hop on for a first-person ride. Hire ticket sellers, janitors, stockers, mechanics, cash collectors and dancing mascots, and train them to work faster. Spend your money at the Wardrobe on hats, shirts, speedy shoes, bigger backpacks and a pet that fetches cash for you. Every day brings a surprise, like a parade, a rainstorm, a lost puppy or a hunt for golden coins.",
    seoDescription: "Free theme park game: walk around your park, build rides, design roller coasters, hire helpers and dress up your manager. Play in your browser.",
    local: true,
    devices: "Keyboard, mouse, or a phone or tablet",
    controls: [
      ["Walk", "W A S D or arrow keys, or drag on the screen"],
      ["Walk to a spot", "Click or tap it (or tap the map)"],
      ["Ride the ride you're next to", "E"],
      ["Rename a ride", "R"],
      ["Coaster workshop", "B (next to your coaster)"],
      ["Close a window", "Esc"]
    ],
    guide: [
      ["Getting started",
        "Stand on the yellow spot behind the ticket booth to let guests in. Every ride and snack stand makes a pile of cash next to it: walk over a pile to pick it up. Stand on a dashed circle to build something new, and your money flows in until it's finished. The yellow arrows always point to your next goal."],
      ["Snacks and broken rides",
        "Walk past a snack machine to grab food, then walk to its stand's counter to fill it up. Empty stands make hungry guests grumpy. When a ride shows a wrench, stand next to it until it's fixed."],
      ["Goals, stars and stickers",
        "Captain Pip gives you goals. Finishing them earns stars, and stars open new lands like Thrill Hill, Pirate Cove and the Space Station, plus the coolest rides. Collect stickers for things like finding the lost puppy or building a coaster that's way too scary."],
      ["Helpers and the Wardrobe",
        "Walk into the Staff Office to hire helpers who sell tickets, sweep, stock snacks, fix rides, collect cash or dance with your guests. Train them to make them faster. At the Wardrobe you can buy hats and shirts just for fun, plus shoes that make you walk faster, bags that carry more snacks, and pets that fetch cash for you."],
      ["Build your own coaster",
        "Stand next to your roller coaster and open the workshop. Add hills, loops, corkscrews, tunnels, splashes and giant drops, and watch the Fun and Scary meters. Too scary and guests get sick. Press Test ride to try it first."]
    ],
    art: "themepark"
  },
  {
    slug: "full-court",
    title: "Full Court",
    category: "Sports",
    genre: "basketball",
    tags: ["basketball", "nba", "2k", "hoops", "nba teams", "jerseys", "dunk", "sports", "franchise", "5 on 5", "3d"],
    tagline: "5-on-5 basketball with a shot meter and five cameras",
    description:
      "Run the floor in 3D 5-on-5 basketball. Hold shoot and let go at the top of the shot meter for a perfect release, cross defenders up, call for screens, throw alley-oops and throw down dunks. All 30 NBA cities with this season's rosters under sound-alike names, four jerseys per team (Home, Away, Statement and City), players who tire, foul out and come off the bench, and packed arenas full of fans in the home team's jerseys. Every team has a big rival.\n\nSwitch between five cameras: Broadcast, Court side, Behind the play, Overhead and Close follow. Play a quick game, take over an NBA team in Franchise mode, or create your own expansion team and build it from the expansion draft up: set your lineup, edit names and numbers, make trades with as many players as you like on each side, sign free agents under the salary cap, chase the playoffs and draft rookies over two rounds.",
    seoDescription: "Free 3D basketball game: 5-on-5 with a shot meter, dunks, five camera angles and a franchise mode with trades and the draft. Play in your browser.",
    local: true,
    devices: "Keyboard, game controller, or a phone or tablet",
    controls: [
      ["Move / sprint", "W A S D or arrow keys / Shift"],
      ["Shoot", "Hold J or Space, let go at the top of the meter"],
      ["Layup or dunk", "J while driving to the rim"],
      ["Pass / steal", "K"],
      ["Crossover", "L"],
      ["Call a screen / alley-oop", "E / I"],
      ["Block or rebound", "J on defense"],
      ["Switch player", "Q"],
      ["Camera / timeout / pause", "C / T / Esc"]
    ],
    guide: [
      ["Shooting",
        "Hold shoot and your player rises into his jump shot while the meter fills. Let go when it reaches the green band near the top. A perfect release almost always goes in, a slightly early or late one sometimes does, and a very early or late one usually misses. A quick tap shoots with a normal release. Good shooters, open looks and fresh legs all help, and a hand in your face hurts. Drive at the rim and press shoot for a layup, or a dunk if your player can get up."],
      ["Running the offense",
        "Pass with K toward the teammate you aim at. Press E and your big man comes up to set a screen on your defender; L crosses over and can leave a defender stumbling. When a teammate cuts to the rim, I throws him an alley-oop. The shot clock is 24 seconds."],
      ["Defense",
        "Let go of the stick and Defense Assist keeps your player in front of his man; steer whenever you want to jump a passing lane. Stay between your man and the basket. Press J to jump for a block or a rebound, and K to reach for a steal, but reaching from behind is a foul. Q switches you to the defender closest to the ball. Five team fouls in a quarter puts the other team in the bonus, and six personal fouls sends a player to the bench for good."],
      ["Cameras and subs",
        "Press C to cycle through five cameras. Tired players slow down and shoot worse, so subs come in at dead balls. Turn auto subs off and make your own changes from the pause menu, where you also find the box score."],
      ["Franchise",
        "Take over an NBA team, or choose Create your own team: pick a city, abbreviation, colors, conference and biggest rival, then build your roster in an expansion draft where every team protects its best 8 players. Pick a team, a season length and a playoff format. Play or sim each game, check the standings and league leaders, and set your rotation on the roster screen. Trade with any team, sign free agents under the salary cap and edit any player's name and number. The top eight in each conference make the playoffs, then the draft has two rounds and players age, improve and retire before the next season."],
      ["Rivalry games",
        "Every team has one big rival, like Boston and Los Angeles L, New York and Brooklyn, Dallas and Houston, or Golden State and Sacramento. When they meet, the two best players on each side get a rivalry X-Factor for that game, marked by an orange ring: Deadeye, Posterizer, Glove, The Wall, Dimer or Glass Cleaner, depending on what they do best."]
    ],
    art: "basketball"
  },
  {
    slug: "golazo-fc",
    title: "Golazo FC",
    category: "Sports",
    genre: "soccer",
    tags: ["soccer", "football", "fc", "11 v 11", "career mode", "packs", "squad builder", "clubs", "national teams", "tournament", "penalties", "free kicks", "3d"],
    tagline: "Broadcast-style 11-v-11 soccer with Career Mode, Dream Squad packs and the Global Cup",
    description:
      "Play full 11-v-11 soccer in 3D with 96 clubs across five leagues, in England, Spain, Italy, Germany and France, plus 48 national teams. The clubs and players have sound-alike names, so the squads may feel familiar. Matches look and feel like a TV broadcast, with lineups before kick-off, goal and card graphics, live stats, replays and a full stadium in your team's colours. Pass, play through balls, whip in crosses, curl finesse shots, chip the keeper and pull off skill moves, then win the ball back with standing and slide tackles. Matches follow the real rules: offside, fouls and advantage, yellow and red cards, injuries, five substitutions, added time, extra time and penalty shootouts.\n\nOpen packs in Dream Squad, build a team with chemistry and play Squad Clashes for coins, or manage a club for whole seasons in Career Mode with transfers and a board target. Take your country through the Global Cup, with the standard 2026 draw or a random one, the eight best third-placed teams and a Round of 32 all the way to the final. Run your own club or nations cup in Tournament mode, set your formation, tactics and set-piece takers, or sharpen your shooting in the Free Kick Challenge. Every goal gets an instant replay, and every match ends with player ratings and a Man of the Match.",
    seoDescription: "Free 3D soccer game with Career Mode, Dream Squad packs, 96 clubs and a 48-nation Global Cup. Play in your browser.",
    local: true,
    devices: "Keyboard, game controller, or a phone or tablet",
    controls: [
      ["Move / sprint", "W A S D or arrow keys / Shift"],
      ["Pass (hold for more power)", "J or Space"],
      ["Shoot (hold for more power)", "K"],
      ["Lob pass or cross / through ball", "L / I"],
      ["Finesse shot / chip shot", "E + K / R + K"],
      ["Skill move", "F and a direction"],
      ["Defend: contain / tackle / slide", "Hold J / K / L"],
      ["Switch player", "Q"],
      ["Timed finish", "Press K again as the shot is struck"],
      ["Team mentality", "1 to 5"],
      ["Camera / pause", "C / Esc"]
    ],
    guide: [
      ["Pick a mode",
        "Kick-Off is a single match between any two teams: all 96 clubs from the English, Spanish, Italian, German and French leagues, or any of the 48 nations. Dream Squad starts you with a pack of 23 players and 5,000 coins: open more packs in the Store, build your eleven with chemistry, and earn coins in Squad Clashes from Beginner to Legendary. Career Mode puts you in charge of a club for full league seasons with a transfer budget and a board target. Global Cup 2026 takes one country through the groups, the Round of 32 and the knockouts, Tournament runs an eight-team cup, and Skill Games has the Free Kick Challenge and a practice arena."],
      ["Shooting like a pro",
        "Hold K for power and aim with the direction keys. For a timed finish, press K again just as your player strikes the ball: get it right and the shot is far more accurate, mistime it and it flies off target. Hold E for a curling finesse shot or R for a chip over a keeper who comes off his line."],
      ["Mentality",
        "Press 1 to 5 during a match to change your team's mentality from ultra defensive to ultra attacking. Your players hold a deeper or higher line to match, and the computer's teams do the same when they are chasing a game or protecting a lead."],
      ["Attacking",
        "Tap J to pass to the teammate you aim at, or hold it for a harder ball. I plays a through ball into space for a runner, and L lofts a pass or, out wide near the box, a cross. Hold K to power up a shot and aim with the direction keys; overpowering it sends the ball over the bar. Hold E while shooting for a curling finesse shot, or R for a chip. Press a button before the ball reaches you for a first-time pass, volley or header."],
      ["Defending",
        "Hold J to contain the player on the ball, staying goal-side without diving in. K is a standing tackle and L a slide tackle; mistime it from behind and it's a foul, maybe a card, or a penalty in your own box. Hold I to send a teammate to press as well, and press Q to switch to the defender nearest the ball."],
      ["Set pieces",
        "At a free kick in range, aim the target in the goal and hold K for power: the dotted line shows how the ball will curl round the wall. At corners, move the target into the box and press L to cross. For penalties, aim and hold K, or as the keeper hold left or right to pick your dive."],
      ["Team management",
        "Before a match, open Team management to choose from eight formations, set your defensive style, width and depth, swap players in and out of the starting eleven and pick your captain and set-piece takers. During a match, the pause menu has live stats, substitutions and the camera choice: Broadcast, Tele-broadcast or Pro."]
    ],
    art: "soccer"
  }
];
