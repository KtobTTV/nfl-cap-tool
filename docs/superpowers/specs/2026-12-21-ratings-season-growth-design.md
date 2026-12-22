# My GM: ratings, a full season, and player growth

Status: waiting for approval. Covers steps 1 to 3 of the full GM mode. Lines marked (my call) were not asked for in those words.

## Why
Decisions made re-signing, in free agency and in the draft should decide how the season goes, players should get better or worse from year to year, and no two runs should play out the same.
Today `playSeason()` makes up a win-loss record, mostly from contract values, with random opponents and no playoffs. `develop()` ages prices, not ability.

## Goals
- Every player has a rating, and moves visibly change the team's strength before the season.
- A season has a real schedule shape, standings, playoffs and a champion.
- Players grow and decline, and potential is hidden.
- A run has a seed. Different seeds give different futures.

## Not in this round
Injuries, awards, coaches, personalities, owner goals, rival GM styles, a history page, in-season moves, play-by-play. Contract pricing for the real 2027 offseason does not change.

## Failure would look like
Ratings fans find silly, the best roster always winning, the league drifting up or down over ten seasons, or a broken saved build.

## Approaches
1. **Blended ratings (chosen by the user).** sumeru-26/NFL-Ratings for 2022-2025, updated with 2026 stats, gaps filled from draft slot, age and contract value. Covers everyone and refreshes weekly. Most work.
2. The repo as it is. Quick, but a year old and without 2026 rookies.
3. Madden or Football GM ratings. Current, but no license to republish.

## What testing showed
- Repo ratings match same-season point margin at 0.83 (flattering, since they come from those games). They predict the next season at 0.35; last season's margin does so at 0.40.
- The repo's code needs play participation data, which nflverse has not published for 2026. So 2026 uses box-score stats, snaps and PFR advanced defense.
- Match with the full rating on held-out seasons: blend 0.59, stats alone 0.50, last rating plus age 0.45. Weakest: OL 0.22 (last rating plus age gets 0.31).
- Average yearly change, in standard deviations: +0.14 through 23, about 0 to 25, -0.07 to 27, -0.18 to 29, -0.24 to 31. Real decline is steeper, because players who lose their jobs drop out of the data.

## 1. Ratings
- New `ratings_build.py`, run by the weekly refresh after `contract_model.py`, writes `ratings.json`. If it fails, last week's file stays. A saved copy of the repo's ratings sits in the project with its MIT notice, and the page credits it.
- Per player: an overall from 40 to 99 (my call: the scale fans know, 70 is an average starter) and three to five skills by position, such as short accuracy, deep accuracy and pocket presence for a quarterback.
- Overall by position is the best of the tested mixes. OL leans on last rating, age, snaps, contract value and honors. K, P and LS use kicking stats where there are any, then contract value.
- Contract value joins a position's mix only if it improves prediction of the next season.
- Players with too little data get a rating from draft slot, age and contract value, marked "est." in the profile.
- Shown on the Re-sign, Free agents, Draft and Roster lists, in trades and in the player profile. A strength line in the bottom bar updates with each move: overall, offense, defense and league rank.
- Prospects show a range, not a number.

## 2. The season
- Strength is the expected starters, weighted by position. Weights are fitted on 2022-2025. Last season's result counts too, in the share that best predicts the next one.
- Schedule: 17 games by the NFL's formula (6 division, 4 and 4 against rotating divisions, 2 same-place, 1 extra), 18 weeks with byes.
- Each game gives a score from the strength gap, home field and luck. Real games decide how much luck there is.
- Seven teams per conference reach the playoffs. Ties break on head-to-head, division record, conference record, then point margin (my call: shorter than the NFL's list).
- Draft order follows the NFL rule: non-playoff teams by record, then by playoff exit.
- After roster cuts, a new Season tab offers: next week, to the playoffs, or the whole season. The next offseason starts from there.

      WEEK 9 OF 18          DET 6-2, 1st NFC North
      DET 27  GB 20         Strength 84 (3rd)
      [Next week]  [To the playoffs]  [Whole season]
      Standings | Your schedule | Playoffs

- Results are saved after each week, so leaving the page loses nothing. Going back into the offseason is blocked once week 1 is played.

## 3. Growth and decline
- Each season every overall moves by age and position, using the measured changes above, made steeper for older players to correct for the dropouts, plus luck.
- Physical skills fall first; skills like processing hold longer.
- Players 25 and under and all rookies have a hidden potential, drawn from the seed. Real players start every run at their real rating; only their futures differ.
- Potential shows as a range that narrows with each season played.
- Asking prices follow ability: a rating change moves the price, replacing the random part of `develop()`. Its average by age and price stays, because that came from real deals.
- The season recap lists who rose and who slipped, by rating and price.

## Seed
- Random draws come from the seed plus the season plus the player or game, so signing one player does not reshuffle everyone else's future.
- The same seed and the same moves give the same results. The seed shows in the plan menu, where a new run can reuse one.

## Saves
- Older browser saves and plan files still open. They get ratings from `ratings.json`, or from contract value for made-up players, and a new seed.
- Only ratings, potential and results are added to a save. If the browser is out of room, the existing message about saving to a file appears.
- If `ratings.json` does not load, the page says so and offers a retry, like the other files.

## How it is checked
- 200 seasons: the spread of wins matches 2022-2025, and the best roster does not always win the title.
- Ten seasons in a row: average rating and the number of stars stay level, and no team is over the cap.
- Every schedule has 17 games a team, one bye each and correct opponents.
- Same seed and moves twice gives the same season; a different seed does not.
- Old saves open. Phone at 375 wide and desktop at 1280, with no page errors.
- The top 10 at each position is shown to the user before ratings go live.

## Build order
Ratings first, live once the user has seen the top 10s. Then the season. Then growth, potential and the seed controls. The seed itself is built with the season, since games need it.

## Left to the builder
Skill names per position, exact weights, layout of the Season tab within the current look, and file layout.
