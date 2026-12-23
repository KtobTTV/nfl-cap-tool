# My GM roadmap

Decisions (2026-12-21): draft rankings come from a public consensus big board, refreshed weekly;
the AI Guided Rebuild is a rules model that runs in the browser; build all three phases, in order.

## Phase 1: fixes and quick wins
- Data: read Over The Cap's injured reserve, practice squad and other non-active tables, not just the
  active roster (Sewell, Hutchinson and Campbell were missing from the Lions). Tag each player's status.
- Hover card: offensive line combined as one group; defensive line stays split.
- Defense layout: three linebackers side by side and higher, safeties deep and spread wide.
- "Plan free agency" button at the top of the page.
- Profiles: games played and missed by season; per-game stats with per-game league ranks.
- Free agency boxes: position filter on "Leaving" and "Your signings"; a clear "Re-signed" tag
  separate from outside signings, plus a filter for each.

## Phase 2: My GM core (the offseason tab)
- "My GM" tab replaces "Plan free agency": free agency mover + mock draft (phase 3) in one place.
- Moves, all checked against NFL rules: cut (before or after June 1, using Over The Cap dead money),
  restructure (base salary to signing bonus, spread over the remaining years plus up to the five-year
  limit), re-sign with a chosen length (1 to 5 years), sign free agents.
  Rules: roster limit 90 in the offseason, cap compliant at the start of the league year,
  veteran minimums by experience, no signing a player already on another team's plan.
- Drag a player to another spot; the players already there slide down the depth stack.
- Side panels: players per position (left) and planned % of cap per position (right).
- Free agents tab: every upcoming free agent, filtered by position, projected length and amount.
- Save file: download the plan as a .json file; upload it later to resume.

## Phase 3: draft, multiple teams, simulator, rebuild
- Mock draft: consensus big board plus each team's needs after its offseason moves
  (a team that signed a high-end starter at a position drafts there less). Rookie contracts by slot.
- One save file holds many teams; players signed by one team leave the pool for the others.
- Simulator: re-sign/cut phase, then 3 or 4 free agency days with offers, then the draft.
  Teams the user edited are left alone unless the cap forces a move.
- AI Guided Rebuild: recommendations for cuts, re-signings with terms, players to let walk,
  free agent targets and draft picks, from the same rules model.

## Status (2026-12-21)
- Phase 1: live.
- Phase 2: live (cuts, restructures, lengths, rules, Free agents tab, side panels, depth chart drag, plan files).
- Phase 3: live. Mock draft on its own tab, prospects from our own average of three public boards
  (The Draft Room, NFL Mock Draft, BigBoard.cc; their terms don't allow republishing a board, so only
  names, positions, schools and our average order are stored, and the list is rebuilt by hand with
  `python build_draft.py <dir of boards>`). Draft order and rookie pay refresh weekly.
  Offseason simulator (re-sign and cut, three FA days, draft) and AI Guided Rebuild (rules) are in My GM.

## GM mode features (2026-12-22)
What the big football games' franchise modes do, and where My GM stands. We copy how a feature works, never a name, art or text.

**Already here:** owner goals and getting fired, real coaches with schemes, rival GMs with styles, multi-day free agency with
competing offers, draft trades, injuries, awards, All-Pros, career stats, history, unlimited seasons, several teams at once.

**Built from that list (Season tab, "This week" and "News"):**
- Weekly game plan: an offense and a defense call against that week's opponent, with your coordinators' read of each. Repeats wear off.
- Practice: light, normal or full pads, against a freshness meter that carries through the season.
- Player types and moods, one private talk a week, and a decision most weeks that changes moods, freshness or the game.
- Staff: four jobs with three levels, paid for with points from wins and weekly goals. Good coordinators can be hired away.
- League news and power rankings for every week.
- Holdouts and trade demands: an underpaid star can stay home from opening day, and an unhappy one can ask out during the season.
  Pay him, talk him round, take the best offer other teams would really make, or wait. Stars on losing computer teams ask out too.

**Tags, tenders and fifth-year options (Re-sign and Contracts tabs):**
- One franchise or transition tag a team each year, first-round, second-round and original-round tenders for restricted free agents,
  and exclusive-rights tenders. Prices are Over The Cap's 2027 projections, moved with the cap, or 120% of last year's pay if that's more.
- Offer sheets both ways: a team can match or take the picks. Tagged stars can hold out.
- Fifth-year options on first-round picks. A player's rating stands in for Pro Bowls when his price is set.

**Undrafted rookies (Draft tab, after the last pick):**
- Anyone left on the board signs for three years at close to the minimum. Each time you sign one, other teams sign three more, and they
  take the rest when the offseason ends. They become restricted free agents after three seasons.

**Added alongside it:** contract extensions, trades during the season, games you can watch, a depth chart you set yourself with roster limits and
injured reserve, ratings that change every week, a new draft class every year, rosters and images of past seasons.

**Also built:** shared leagues, where friends each run a team online.

**Next, in this order:**
1. Scouting: spend scouts to narrow a prospect's rating range.
2. Contract talks over several rounds, with guarantees, incentives and no-trade clauses.
3. Practice squad moves and weekly waivers.
4. Ability tiers for stars, and weather for late-season games.

**Left out:** playing the game with a controller, card packs, coach outfits, broadcast packages.
