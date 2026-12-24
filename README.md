# NFL cap field

An interactive NFL salary cap explorer. Pick any of the 32 teams and a season (2026–2030) to see:

- **Field view**: offense or defense laid out on a field, with each position's players and cap hits.
- **List view**: every player under contract, grouped by position, with their cap hit for each season and unit totals.
- **Player profiles**: choose any player for their full contract (total value, guarantees, void years, base salary and bonuses by season, dead money and cap savings if released or traded) and this season's stats with their rank at their position.
- **Cap tracker**: offense, defense, and everything else against the salary cap, plus cap space.

Open it: https://ktobttv.github.io/nfl-cap-tool/

## Data

- Contracts and cap numbers come from [Over The Cap](https://overthecap.com). The date on the page shows when they were pulled.
- The cap for 2026–2027 is each team's adjusted cap, and 2028 is Over The Cap's projection. 2029–2030 are estimates (+5% a year).
- Contract summaries, player bios and season stats come from [nflverse](https://github.com/nflverse/nflverse-data) (open data; its contract data is also from Over The Cap). Stat ranks compare players at the same position league-wide; rate stats need a minimum number of attempts.
- My GM builds can continue into later seasons. The season in between is simulated, player values change at rates measured on real players since 2019, and the 2028 to 2033 drafts use real college players and recruits. Drafts after that use made-up prospects, because nobody that young has been ranked.
- When a My GM season ends, the build keeps every team's final roster and every score. All 32 teams are kept for the last five seasons, and the teams you ran before that. The Roster tab shows them, and the saved image can cover one season or several.
- `classes.json` holds those later classes, best first, built by `build_classes.py` from early draft boards, freshman All-America teams and recruiting rankings read by hand (only names, positions, schools and our own combined order are kept). My GM trusts that order less each year (`CLW` in `index.html`): 2030 and later are pure luck, different in every run. When a new season starts, the first class moves into `draft.json`.
- Extensions in My GM add new years to a deal with three seasons or fewer left. 40% of the new money is a signing bonus spread over up to five seasons, and the rest is salary in the new years. Drafted players have to finish their third season first (undrafted ones their second). The asking price is the same market estimate used for free agents. In later seasons it follows the player's rating, his age and the salary cap. The best players at a position (about the top five) start from the richest deal there and ask for about 4% more, up to a ceiling for the position, and a young player asks to be paid for part of the potential he hasn't reached.
- During a My GM season, players and future picks can be traded until the deadline after week 9. Player values come from price, rating, age, contract and health, on the draft-chart scale. The old team keeps the bonus money already paid, and it lands on its next cap; the new team pays the salary that is left.
- My GM trades are also open while teams re-sign and cut, on the Trades tab, and can include this year's picks. The old team is charged for all its remaining bonus money that season, as in a real trade before June 1, and the new team pays the full salary. Trades close when free agency opens.
- In the draft room, star prospects to list them first (saved with the plan). A prospect's potential stays hidden until you draft him, and rookies taken by computer teams keep theirs hidden until the season starts. Up to three teams can call about your pick: accept, counter or decline each. A caller has a hidden limit, higher when a rival is also calling, and hangs up if you ask for far too much.
- Watching a game in My GM: the final score and every player's line are drawn first, then the plays are built to match them, so the watched game, the box score and the season stats always agree. Nothing extra is saved.
- When injuries leave a team short at a spot, a real unsigned free agent is called up to play it. `cuDraw` picks a few per team once a season and saves them as `season.cu`, `{team: {position: [[id, name]]}}`; they keep the same middling rating the stats always used for that spot, so scores don't change.
- In the watched game, `gdScene` sets up each play (who blocks whom, who makes the tackle and where) and `gdStep` moves the 22 men, with real running speeds.
- Calling plays in My GM: a game you call is played forward snap by snap from the two teams' strength, and its result replaces the simulated one. Only your calls, the score and the stat lines are saved (`season.pl`); the same calls always rebuild the same game. A call holds the formation and the play (`iform:dive`); the formation shifts the odds and how the defense lines up (`PGF`). A `to+` in front is a timeout you took before that snap. How much you call (nothing, big plays, every snap) is a setting you can change mid-game; it never changes what the coach would do. `v` says which rules the game was played under: 1 is from before timeouts, and those games must keep replaying the old way, so add a new number when you change how a game plays out. An unfinished game is kept in `season.pd`.
- Profile photos load from ESPN by player id, with NFL.com as the backup; `profiles_build.py` stores the id.
- During a My GM season, player ratings move week to week: part of each player's yearly growth or decline shows up in season, at his own pace, and the weekly game odds and stats use the new ratings. Each player card keeps his rating, stats and injuries by season.
- `market_check.json` is kept by hand: how far top free agents' prices move once published projections are weighed in, with the sources. Graded on the 2025 and 2026 classes, projections by reporters beat the model on big names and a blend beat both. Redo it when a new season starts.
- Void years: `build_page.py` marks the first void year of a contract, and the page ends the deal there. The leftover charge stays on the team as dead money, or stays spread if his old team re-signs him before free agency.
- `honors.json` holds All-Pro and Pro Bowl selections since 2012 (from Wikipedia, by `build_honors.py`). `contract_model.py` uses them as a measure of quality that stats miss, mostly for linemen and corners.
- `pick_trades.json` lists real pick trades and is kept by hand; `build_draft.py` applies it to the draft order.
- Contract estimates in My GM come from `contract_model.py`, trained on every free agent deal and extension signed since 2015 (nflverse's contract history, snap counts, stats and Pro Football Reference advanced stats). `python contract_model.py --backtest` checks it against classes it wasn't trained on.
- Jerseys on the field are filled by cap hit, not the team's actual depth chart. In My GM the best rated players start until you drag them into your own order, and the season is played with that order.
- My GM's Special teams view has one kicker, punter, long snapper and returner. The data doesn't say who returns kicks, so the page picks the fastest good backup among receivers, backs and defensive backs until you choose. The kicker's rating affects his field goals. The returner and punter are the men you see in watched games; they and the snapper don't change results.
- My GM follows the NFL's 2026 roster limits: 90 in the offseason, then 53 active and 16 on the practice squad (six with more than two seasons). An injury that costs at least four games puts a player on injured reserve, and a team can bring back eight a season, ten with the playoffs. Shorter injuries drop him to the bottom of the depth chart.
- Team logos load from ESPN's image server. They are the property of their teams and the NFL.
- After a single week is played, the week in review opens (`wkOpen`): that week's games with their box scores, headlines, division standings, injuries, signings and trades. `wkInfo` works it out from the season, so nothing is saved but the "Show after every week" switch. The Season tab reopens it for any week so far. The Super Bowl and skipping several weeks keep their own effects.
- The have and need counts by position (`needBar`) show wherever players are added: Re-sign, free agents, the draft and undrafted rookies, trades, and signings during the season, when only healthy players count. A new place to add players needs an entry in `NBAR`.
- My GM's effects (stamps, the calendar sweep, final scores, rolling numbers) come from one place, `fxSee` in `index.html`. It runs after every redraw, compares the plan with how it looked before, and plays the effect for whatever changed, so new kinds of moves only need a line in `fxDiff`. They never block a click, and they stay off when the device asks for less motion.

## Other sports

`sports.js` draws the row of sports at the top of every game. Each sport lives in its own folder (`nba`, `mlb`, `nhl`, `cfb`, `cbb`) and its page loads `../sports.js`. A sport appears in the row once its folder is on the site.

`awards.js` is the award ceremony every My GM shares: the Heisman, the Wooden Award, and an MVP show for the NFL, NBA, MLB (one award per league) and NHL. Each page calls `AwardShow.watch` after it redraws, and the show plays once when that season's award is decided: at the start of the playoffs in the NBA and NHL, and after the last game everywhere else. A "Watch the ceremony" button by the awards plays it again. When the winner is on your team, you pick one of four answers. The lines are in `SPORT`, `MORE` and `THANKS` at the top of the file. Everyone is a drawn character with the same face colors, not a likeness, because the players are real people. It changes nothing in the game and saves only the sound setting.

## NBA

`nba/` opens like the NFL page: one team at a time, its players at their spots on the court with their contracts, a switch for five seasons, highlights, salary lists and league payrolls. **Players** lists every contract in the league. **My GM** is a full game: set the rotation, trade, sign free agents, draft and play whole seasons, for as many years as you like. It saves itself in the browser, with a save file you can download. It opens at https://ktobttv.github.io/nfl-cap-tool/nba/ (`#BOS` opens a team, `#players` the list, `#gm` the game).

- `cover.js` and `cover.css` are the team pages. They show the real contracts in `data.js` and never the saved game. The court line-up is the best five by rating, not the team's own depth chart.
- My GM uses the same screen as the NFL page: tabs down the left (along the bottom on a phone), the team's numbers on top, the stages of the year, a side panel, and the next step at the bottom. The arrows and the team name look at any team; only your own can be changed.
- **Watch game** opens `courtside.js` and `courtside.css` in the repository root, a game viewer made to be shared by both basketball sports. It turns the box score into plays that add up to it, and you can call your own team's plays. The comment at the top of the file explains how to use it.
- The depth chart on **Roster** decides who starts and who plays. When a starter is hurt, the next man at the spot steps in. **Sim week** ends with a summary of the week; box scores are kept for the last seven days.
- `engine.js` holds the rules and the simulation, without any page code. `ui.js` draws the screens, `data.js` is the league.
- Teams, positions and overall ratings follow the latest NBA 2K27 roster update, read by hand from 2kratings.com into `ratings-2k.txt`. The three-point number is 2K's own. The other skill numbers and each player's potential are our estimates.
- Contracts are in `contracts.txt`, read by hand from shamsports.com and news reports. An `E` marks an extension whose amount we had to estimate.
- **After a 2K roster update**: change `ratings-2k.txt` (and `contracts.txt` for new deals), then run `node nba/update.js 2027-01-15` with the date of the update. It lists anyone who still needs an age or a contract.
- Rules in the game: salary cap, luxury tax and both aprons, rights to your own free agents, mid-level, room and minimum deals, maximum salaries, restricted free agents, two-way contracts, salary matching in trades, the ban on trading first-round picks two years in a row, the play-in, and the new 2027 lottery.
- Left out: pick swaps, sign-and-trades, trade exceptions and extensions during a contract. Every team has full rights to its own free agents.
- The 2027 draft uses real prospects and the 2028 class starts with ten real recruits. Later players are made up.
- `node tests/test_nba.js` checks the rules and plays eight seasons. `node tests/test_courtside.js` checks that the plays add up to the box scores.

## Head coaches

Every sport has a head coach (a manager in baseball) with an archetype and a skill tree. `coaches.js` holds all of it: the archetypes and skills of each sport as data at the top, then the rules, then the screen. Each game calls `Coaches.make` once in its engine and asks it what a coach is worth where games, growth, injuries and offers are worked out.

- He earns experience from wins, playoff rounds and titles. Each level is a point to spend in one of three branches, and a second archetype opens at level 10.
- What counts is how far a coach is above or below the league average, so the league as a whole never gets better or worse.
- Computer teams spend their points too, and those that keep losing change coaches. You can hire one of three each offseason.
- In the NFL only teams run by people have a tree. Its tactics are added to the week's points when the week is played, so nothing already played changes.
- Saves from before this open as they are, and get their coaches the first time they are asked for.

`python3 build_coaches.py` writes `coach_names.js` with every NBA, NHL, MLB, FBS and Division I coach from ESPN's roster pages. NFL coaches and their schemes are in `index.html` (`HCR`). Archetypes and levels are the game's own and say nothing about the real people. Checks: `node tests/test_coaches.js`.

## Playing with friends

**Play with friends** in My GM starts a shared league: each player runs one team from their own computer. Free agency days, the draft, every week and the next year wait until everyone has advanced, and trades between players need the other one's yes.

- The league is kept in a free Firebase Realtime Database. Its address is `MPDB` in `index.html`; leave that empty to hide the feature. `firebase-rules.json` is what the database's Rules tab has to hold.
- There are no accounts. A league is found by its 12-letter code only, and anyone with the code can join and make moves.
- Every save goes through only if it follows the last one, so two players can't overwrite each other. The later one's moves are put on top of the new plan, or taken back if they clash.
- Draft stars stay in each player's own browser. A drafted prospect's potential shows only to the player who took him until the season starts. Only a team's own player can tag, tender or call plays for it, and when two players meet, nobody calls plays.
- `node tests/test_shared_league.js` checks how two players' moves are combined.

## College basketball

`cbb/` opens on a school's roster on a court with each player's NIL money (`teams.js`), with a list of every player at `#players`. My GM, at `#gm`, runs any of the 365 Division I men's programs from today's real rosters, records and schedule. https://ktobttv.github.io/nfl-cap-tool/cbb/

- `engine.js` holds every rule and works without a page, `ui.js` draws it, and `data.js` is built by `build_data.py` from the open [hoopR data](https://github.com/sportsdataverse/hoopr-mbb-data) (CC BY 4.0). To refresh it, clone that repository and run `python cbb/build_data.py <folder>`. Games already started keep the data they began with.
- Player ratings are ours: box score production tied to how strong each team has been, over this season and part of last. A rating of 70 is an average Division I player, and 2.25 rating points are worth one point per 100 possessions.
- Rules followed: five years of eligibility from enrollment, 15 scholarships, a 15-day portal after the title game, and the 76-team tournament that starts in 2027. Conference moves announced for July 2027 happen after the first season.
- Schools don't publish pay. `reported.js` is kept by hand: roster totals and player figures from news reports, and On3 valuations, each with its source. Add a player by ESPN id. Everything else is an estimate from `E.pays` in `engine.js`, and the page always marks which is which.
- High school recruits are made up on purpose: the real ones are minors.
- Recruits, transfers and your own players all choose the same way (`util`): winning, money, minutes, distance from home and how well you've recruited them. The chance shown is the chance used.
- My GM is laid out like the NFL one: tabs down the left (four along the bottom plus More on a phone), team numbers on top, the stages of the year, and the next step at the bottom. `draw()` in `ui.js` builds it, and `body.mygm` turns its styles on.
- Saves live in the browser's IndexedDB, not localStorage, because a league is about 1.5 MB.
- The Roster tab's depth chart is saved in `G.dep` (`E.depth`, `E.setDepth`) and sets the minutes in games. Drag works with a mouse, a long press or the arrow keys.
- Playing a week shows the calendar turning, then a summary built in `recap()` from the news and games since the last one.
- `build_data.py` also stores the current AP poll, which is the ranking next to school names until the game's own poll takes over.
- Watch game opens the shared viewer, `courtside.js`. `E.tip` works out the result first, and `E.hold` keeps what you watched until its round is played, so the game never counts twice.
- `node tests/test_cbb.js` plays 16 seasons and checks the brackets, box scores, rosters and budgets.

## College football

The page opens like the NFL one: every school's current players on the field with their NIL money, a list of every player, and the game behind the My GM card (`#gm`). `front.js` and `front.css` draw it, and the game's own scripts load only when someone opens it.

- `build_nil.py` writes `cfb/nil.js`. Each figure is a reported deal, On3's published valuation, or our estimate, and the page marks which. Estimates come from the College Sports Commission's official pay by position, EA ratings and published roster costs; the script explains the method.
- `nil_public.txt` holds the public figures by hand, with links. Add a deal or refresh the On3 list there, change `AS_OF` in the script, and run `python cfb/build_nil.py`.

The game:

`cfb/` is a separate game with its own page: https://ktobttv.github.io/nfl-cap-tool/cfb/. It shares nothing with the NFL page but its look, and it saves in the browser (IndexedDB, one school at a time).

- `sim.js` plays one game snap by snap. Every game in the country goes through it, so scores, box scores and season stats always agree. `league.js` holds the rest of the world (rosters, money, schedule, polls, playoff, recruiting, portal) with no screen code, and `ui.js` draws it.
- `game.js` and `game.css` are the simulator screen, the NFL page's game day redrawn for college: 22 named players, 1×, 2× and 4× speed, play calling, and the box score on the right. The drawing only shows what `sim.js` already decided. Each game played leaves a "ticket" (its seed, the two lineups and your calls), and `L.again` plays the same game again from it. That's how every game in the country has a box score and a replay. A season's tickets sit beside the save, one record a week.
- The rules follow December 2026: 105-man rosters, five seasons in five years with no redshirts, a $21.3M revenue-sharing cap per school, one portal window in January, and the 24-team playoff that starts in 2027. They sit in `L.RULES` at the top of `league.js`. From 2028 a second transfer sits out a season, as in the Protect College Sports Act, which Congress had passed but which wasn't signed yet when this was written. The Group of Six title games were undecided too; the game keeps them.
- Players and ratings come from EA Sports College Football's latest roster update. The ratings belong to Electronic Arts. To pick up a newer one, run `python cfb/ea_build.py` (about six minutes, one page at a time, writes `ea.json`) and then `python cfb/build_data.py`, which writes `data.js`. A save keeps the players it started with.
- The game opens in January 2027, so `build_data.py` moves everyone up a year and takes out seniors who have used five years and the players in the NFL game's 2027 draft. Seniors who never redshirted get the fifth year the new rule allows. `extra.txt` holds about 90 players EA leaves out, with ratings estimated from their 2026 stats. This year's top signees and the class of 2028 are real names from `classes.json`; other freshmen are made up.
- `teams.txt` is kept by hand: conference, colors, ESPN logo id, SP+ of December 20, 2026, and our own prestige number. Position prices come from ESPN's 2026 survey of general managers; budgets are our estimates.
- `now_public.txt` holds what's true today, kept by hand with links: who has said he's entering the portal, and the playoff committee's last top 25. After changing it, set `AS_OF` in `build_now.py` and run `python cfb/build_data.py`, then `python cfb/build_now.py`, which writes `now.js` and lists any name it can't match. Those players start a 2027 game on their way into the portal, and you can put anyone else in from the Portal tab.
- The Roster tab draws the depth chart on the front page's field (`window.CFBField` in `front.js`). After each week `L.playWeek` fills `S.sum`, and the recap reads it.
- The screen follows the NFL's My GM: tabs down the left (across the bottom on a phone), live numbers on top, the offseason stages or the season's weeks under them, and the next step in the bar at the bottom. `TABS` in `ui.js` lists the tabs; Season and History appear once there's something in them.
- `node tests/test_cfb.js` plays two seasons and checks the rules along the way.

## Refreshing the data

A GitHub Action (`.github/workflows/refresh-data.yml`) pulls fresh contracts and stats every Tuesday (after Monday night's game) and republishes the site when anything changed. To refresh right away, open the **Actions** tab, pick **Refresh contracts and stats**, and click **Run workflow**.

To refresh by hand instead:

Requires Python 3 with `beautifulsoup4`, `pandas`, `pyarrow` and `scikit-learn`.

```
python otc_scrape.py otc.json otc_detail.json
python profiles_build.py
python contract_model.py
python build_page.py
```

Then commit and push `index.html`, `otc.json`, `otc_detail.json`, `estimates.json` and the `profiles` folder.
