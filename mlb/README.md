# My GM: MLB

A Major League Baseball version of My GM: take over a team in the 2026-27 winter, sign free agents, trade, run the draft and play the seasons out. Open it at `mlb/`; it shares nothing with the NFL page except `../sports.js`, the row of sports at the top.

- `index.html` is the page, `app.js` the screens, `engine.js` the rules (payroll, prices, trades, lineups) and `sim.js` the seasons (every plate appearance), playoffs, draft, free agency and the turn of the year. The last two have no page code, so `node mlb/tests/test_engine.js` can play whole leagues.
- `data.js` is built from the plain tables in `data/` by `python mlb/build_data.py`. Edit the tables, not `data.js`.
- A league saves itself in the browser (`mlb-gm-save`) and can be saved to a file.

## Payroll rules

The labor agreement ran out on December 1, 2026 and the owners locked the players out, so nobody knows the real 2027 rules. A new league picks one of two sets (`R` in `engine.js`):

- **Luxury tax:** the last agreement's 2026 numbers carried into 2027: lines at $244M, $264M, $284M and $304M, rates of 20/30/50% for a first, second and third year in a row, plus the surcharges. A payroll $40M over the line drops a team's first draft pick ten spots. The lines grow 2% a year from 2028, which is our guess.
- **Owners' salary cap:** the offer of November 23, 2026: a $258.2M hard cap and a $180.2M floor from 2028, with the luxury tax in 2027. The floor is shown but not enforced. Teams already over the cap can't add salary, and computer teams move contracts until they fit.

Minimum salary, arbitration after about 2.8 years of service, free agency after six, a 26-man active roster and a mid-July draft with a lottery for the first six picks follow the last agreement. The budget each owner allows is ours, based on payroll, market and results.

When a new agreement is signed, change `R` and the two descriptions in `startScreen`.

## Where the data comes from

Everything was read by hand from public pages on December 22 and 23, 2026.

- `contracts.txt`: 2027 and later pay, age and service time from FanGraphs RosterResource. Arbitration salaries are its estimates. `teams.txt` has its 2027 luxury tax totals; the difference from our own sum (buyouts, deferred money) is carried as each team's "other" charge in 2027 only.
- `hitters.txt`, `pitchers.txt`: 2027 FanGraphs Depth Charts projections. Positions are ours.
- `the_show.json`: ratings and skills from MLB The Show 26, written by `show_build.py`.
- `free_agents.txt`: who was unsigned when the lockout began (Baseball America, ESPN), with ESPN's contract projections. The WAR estimates are ours.
- `prospects_top100.txt`: Bleacher Report's offseason top 100. `prospects_draft.txt`: DraftBallr's 2027 consensus board. Only names, positions, teams and schools are kept; potential is drawn at random around the ranking, so it differs in every league. Later drafts, foreign signings and the rest of each farm system are made up.
- `*_without_projection.txt`, `ages.txt`, `positions.txt`: our own fill-ins for players the pages leave blank.

## Not in this version

Trading draft picks (the real rules barely allow it), the Rule 5 draft, option years and waivers, qualifying offers, no-trade clauses, and Shohei Ohtani's pitching: he only hits here.
