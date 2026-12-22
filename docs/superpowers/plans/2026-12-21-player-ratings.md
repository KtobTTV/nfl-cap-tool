# Player Ratings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Give every player an overall from 40 to 99 and position skills, refreshed weekly and shown throughout My GM.

**Architecture:** `ratings_build.py` imports `contract_model.py` for its player features, joins a saved copy of the NFL-Ratings seasons, and writes `ratings.json`. The page loads that file on demand, like profiles. The season and growth parts get their own plans once this is live.

**Tech Stack:** Python 3.12, pandas, scikit-learn; vanilla JS in `index.html`.

**Spec:** docs/superpowers/specs/2026-12-21-ratings-season-growth-design.md

## Global Constraints
- Overall runs 40 to 99; 70 is an average starter at the position.
- Three to five skills per position. K, P and LS have an overall only.
- Players with too little data are marked "est.".
- NFL-Ratings is MIT: keep its notice beside the copy and credit it on the page.
- If the build fails, last week's `ratings.json` stays.
- Ratings go live only after the user has seen the top 10 at each position.
- Contract prices do not change.

## Review Focus
- A player who missed all of 2026 keeps a rating from earlier seasons and is not dropped to the floor.
- Two players with the same name get their own ratings (match on id, never name).
- A 2026 rookie with no snaps gets an "est." rating from draft slot.
- A player whose listed position changed (tackle to guard) still gets a rating.
- `ratings.json` fails to load: the lists still work without ratings and offer a retry.

### Task 1: The saved copy
**Files:** Create `ratings_base.json`, `licenses/NFL-Ratings-LICENSE.txt`, `tests/test_ratings.py`
**Produces:** `{season: {gsis id: [position, overall z, reliability, {skill: 0-99}]}}` for 2022 to 2025.
- [ ] Test: four seasons, 1,350+ players each, every z between -5 and 5
- [ ] Build it, run `python -m unittest tests.test_ratings`, commit

### Task 2: Choose the mix
**Files:** scratch only
- [ ] For 2023 to 2025, rate players from what was known at season's end, using last ratings, stats and price in different mixes
- [ ] Score each mix on the next season: player rating, and team point margin. Keep contract value only where it helps

### Task 3: `ratings_build.py`
**Produces:** `ratings.json` = `{"season": int, "r": {otc id: [overall, est 0|1, [skill, ...]]}, "skills": {position: [label, ...]}}`; `build(season) -> dict`
- [ ] Tests: every active-roster id in `otc.json` is present; overall is 40 to 99; the average projected starter is 68 to 72 at each position; every top-10 player at a position took part in 400+ snaps in one of the last two seasons; the Review Focus cases for injury, rookies and position changes
- [ ] Implement, run tests, commit

### Task 4: User check
- [ ] Show the top 10 at each position and wait for the user

### Task 5: On the page
**Files:** Modify `index.html`, `.github/workflows/*.yml` (new step after pricing, `continue-on-error`, file added to the diff and commit lists)
**Produces:** `ovr(id) -> number|null`, `skills(id) -> [[label, n]]`, `teamOvr(team) -> {all, off, def, rank}`
- [ ] Overall on the Re-sign, Free agents, Draft, Roster and trade lists; skills in the profile; strength in the bottom bar, updating after each move
- [ ] Prospects show a range by draft slot
- [ ] Check at 375 and 1280 wide with the file loaded and blocked, then publish
