# NHL: contracts and My GM

Every NHL contract, team by team on the ice, plus My GM: run an NHL team through trades, the draft, free agency and full seasons. It is a page of its own at `/nhl/`. Nothing here is shared with the NFL game.

## Files

| File | What it does |
|---|---|
| `engine.js` | The rules and the league. No drawing. Runs in the page and in Node. The whole save is one plain JSON object. |
| `teams.js`, `teams.css` | The front page: each team's contracts on the ice or in a list, and the list of every player. It only reads `data.js`. |
| `ui.js`, `play.css`, `style.css`, `index.html` | My GM, at `#gm`. `play.css` is the game's frame: tabs, top numbers, stages, side panel and bottom bar. Saves go to the browser (IndexedDB) or to a file. |
| `live.js`, `live.css` | The game screen: watch or coach a game on the ice, with the box score, plays, shot map and win chance. `engine.js` decides every moment; this only draws it. |
| `week.js`, `week.css` | The season page, the weekly summary, the depth chart you drag, and the positions list. |
| `data.js` | Every team, player, contract, pick and game. Made by `build_data.py`; don't edit it by hand. |
| `ea.json` | EA's ratings, made by `ea_ratings.py`. |
| `draft_history.json`, `draft_2027.json`, `picks.json`, `teams.json` | Kept by hand. |

Refresh EA's ratings: `python3 nhl/ea_ratings.py`. Then refresh the real rosters, stats and contracts (needs numpy): `python3 nhl/build_data.py`

Test: `node nhl/tests/engine.test.js`

## Credits

- Contracts, clauses, dead cap, rosters and injuries: [nhl-contracts](https://github.com/ehlersio/nhl-contracts), CC0.
- Stats, player values, schedule and bios: [Puck Nightly open data](https://github.com/nightlydata-official/nhl-analytics-open-data), CC BY 4.0. Changed: joined to the contracts and turned into ratings.
- Overall ratings of 84 and up: [EA SPORTS NHL 27](https://www.ea.com/games/nhl/ratings), read by `ea_ratings.py`. They belong to Electronic Arts.
- 2027 draft board: the average order of the Daily Faceoff, The Hockey News and TSN rankings.
- Logos and player photos load from the NHL's site and belong to the NHL and its teams. When they don't load, the page shows the team's letters and the player's number.

## Rules and where they come from

- Cap: $104M in 2026-27 and a floor of $76.9M; $113.5M and $83.9M in 2027-28 ([NHL](https://www.nhl.com/news/nhl-nhlpa-announce-team-payroll-ranges-for-next-3-seasons-through-2027-28)). $127.5M in 2028-29 is a projection. After that we add 5% a year.
- Contract length (7 years for your own player, 6 for others), 84 games, minimum pay, retained salary and draft rights: the 2026 labor agreement ([NHL](https://www.nhl.com/news/nhl-new-collective-bargaining-agreement-details), [PuckPedia](https://puckpedia.com/salary-cap/2025-cba)).
- Offer sheets: the 2026 thresholds ([Pro Hockey Rumors](https://www.prohockeyrumors.com/2026/05/nhl-sets-offer-sheet-thresholds-for-2026.html)), raised with the cap in later years.

## Estimates and shortcuts

- Every game in the league is played moment by moment (shots, hits, penalties, goals), about 100 moments a game. Skating and passing between those moments is drawn to fit, not simulated.
- A game week runs Tuesday to Monday, because the season opens on a Tuesday. Box scores of other teams' games are kept for this week and last week.
- On the front page, players are placed by listed position and ice time. Extra centers fill in on the wing.
- The contract source is thin on AHL deals for some teams, so the AHL view can be short or empty.
- Front page cap totals don't subtract long-term injury relief, so a team can show as over the cap. In later seasons they count signed deals only.
- EA publishes overall ratings for 300 NHL players, 84 and up, and those are used as they are. Everyone below 84 is ours: ranked by recent production, age and draft position, then placed on EA's scale. So is every "could reach" number.
- Inside the engine ratings are spread out more than EA's (its 300th best player is an 84). `SCALE` in `build_data.py` turns one into the other.
- About 250 contract seasons had no public figure. They are filled in from what similar players earn.
- Cap hits count for the full season, not day by day. Long-term injury relief stops at an estimated average salary unless the player is out for the year.
- Waivers: under 25 with fewer than three NHL seasons is exempt. The real table is longer.
- The playoff lineup cap, the 35-and-over contract rule, performance bonuses and the junior-to-AHL age rule are not in the game.
- Conditions on traded picks are dropped, except top-pick protection in the first round.
- The 2027 draft has 75 real prospects. The rest, and every later class, are made up.
- Computer teams reach the salary floor by taking on contracts, but in some later seasons a few still finish several million short.
