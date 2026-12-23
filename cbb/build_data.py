"""Build data.js for the college basketball GM game.

Usage:
    git clone --depth 1 --filter=blob:none https://github.com/sportsdataverse/hoopr-mbb-data <dir>
    python cbb/build_data.py <dir>

Reads the open hoopR data (CC BY 4.0): rosters, box scores since 2022, this season's schedule and the
team ratings it carries. Writes teams, players (rated by us), this season's stats so far and every game
left to play. Only our own ratings are stored.
"""
import json, math, pathlib, re, sys, urllib.request
import numpy as np
import pandas as pd

SRC = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(__file__).parent / "data.js"
SEASON = 2027
STATS = ["points", "rebounds", "assists", "steals", "blocks", "turnovers", "field_goals_made", "field_goals_attempted",
         "three_point_field_goals_made", "three_point_field_goals_attempted", "free_throws_made", "free_throws_attempted"]

# Conference order, short name, and a typical men's basketball player budget in $M for 2026-27.
# The first five are set from published averages and the rest from rough published estimates. They are guesses.
CONFS = {
    "Atlantic Coast Conference": ("ACC", 11.8), "Big 12 Conference": ("Big 12", 13.8), "Big East Conference": ("Big East", 13.0),
    "Big Ten Conference": ("Big Ten", 13.0), "Southeastern Conference": ("SEC", 17.0), "American Conference": ("American", 2.6),
    "Atlantic 10 Conference": ("Atlantic 10", 2.5), "Pac-12 Conference": ("Pac-12", 3.2), "Mountain West Conference": ("Mountain West", 3.0),
    "West Coast Conference": ("West Coast", 2.3), "Missouri Valley Conference": ("Missouri Valley", 2.1), "Mid-American Conference": ("MAC", 1.8),
    "Sun Belt Conference": ("Sun Belt", 1.7), "Conference USA": ("CUSA", 1.8), "Coastal Athletic Association": ("CAA", 1.7),
    "Big West Conference": ("Big West", 1.6), "Horizon League": ("Horizon", 1.6), "Southern Conference": ("Southern", 1.7),
    "ASUN Conference": ("ASUN", 1.6), "Ivy League": ("Ivy", 1.4), "The Summit League": ("Summit", 1.5), "United Athletic Conference": ("United", 1.5),
    "Big Sky Conference": ("Big Sky", 1.4), "Big South Conference": ("Big South", 1.4), "Metro Atlantic Athletic Conference": ("Metro", 1.2),
    "Ohio Valley Conference": ("Ohio Valley", 1.1), "Patriot League": ("Patriot", 1.1), "America East Conference": ("America East", 1.1),
    "Southland Conference": ("Southland", 1.1), "Northeast Conference": ("Northeast", 0.9), "Mid-Eastern Athletic Conference": ("MEAC", 1.0),
    "Southwestern Athletic Conference": ("SWAC", 1.0)}


def box(y):
    b = pd.read_parquet(SRC / f"mbb/player_box/parquet/player_box_{y}.parquet")
    b = b[b.athlete_id.notna() & b.team_id.notna()].copy()
    for c in ("athlete_id", "team_id", "opponent_team_id", "game_id"):
        b[c] = pd.to_numeric(b[c], errors="coerce").fillna(0).astype("int64")
    for c in STATS + ["minutes", "offensive_rebounds", "fouls"]:
        b[c] = pd.to_numeric(b[c], errors="coerce").fillna(0)
    return b.drop_duplicates(["game_id", "athlete_id"])


def torvik(y):
    t = pd.read_csv(SRC / f"torvik/{y}_team_results.csv", index_col=False)
    return {r.team: (r.adjoe, r.adjde) for r in t.itertuples()}


def inches(h):
    m = re.match(r"(\d+)' *(\d+)", str(h))
    return int(m[1]) * 12 + int(m[2]) if m else None


x = pd.read_parquet(SRC / f"mbb/crosswalk/parquet/mbb_team_crosswalk_{SEASON}.parquet")
x["tid"] = x.espn_team_id.astype(int)
x = x.sort_values("espn_short_name").reset_index(drop=True)
idx = {t: i for i, t in enumerate(x.tid)}
N = len(x)
ros = pd.read_parquet(SRC / f"mbb/rosters/parquet/rosters_{SEASON}.parquet")
ros["tid"] = ros.team_id.astype(int)
ros["aid"] = ros.athlete_id.astype("int64")
ros = ros[ros.tid.isin(idx)].drop_duplicates("aid")
boxes = {y: box(y) for y in range(2022, SEASON + 1)}
first = {}
for y in sorted(boxes):
    for a in boxes[y].athlete_id.unique():
        first.setdefault(int(a), y)

# ---- team strength: early ratings as the starting point, moved by every result so far ----
prior = torvik(SEASON)
PO = np.array([prior[b][0] for b in x.bart_team]); PD = np.array([prior[b][1] for b in x.bart_team])
MU = (PO.mean() + PD.mean()) / 2
b27 = boxes[SEASON]
g = b27.groupby(["game_id", "team_id", "home_away"]).agg(
    pts=("points", "sum"), fga=("field_goals_attempted", "sum"), fta=("free_throws_attempted", "sum"),
    orb=("offensive_rebounds", "sum"), to=("turnovers", "sum"), opp=("opponent_team_id", "first")).reset_index()
g["poss"] = g.fga - g.orb + g.to + 0.475 * g.fta
neutral = {}
sch = pd.read_parquet(SRC / f"mbb/schedules/parquet/mbb_schedule_{SEASON}.parquet")
for c in ("home_id", "away_id", "game_id"):
    sch[c] = sch[c].astype("int64")
neutral = dict(zip(sch.game_id, sch.neutral_site.fillna(False).astype(bool)))
A = np.zeros((2 * N, 2 * N)); y = np.zeros(2 * N)
W0 = 1 / 5.5 ** 2   # the early rating can be off by about 5.5 points per 100
for i in range(N):
    A[i, i] += W0; y[i] += W0 * (PO[i] - MU); A[N + i, N + i] += W0; y[N + i] += W0 * (PD[i] - MU)
pace = {}
for r in g.itertuples():
    if r.team_id not in idx or r.opp not in idx or r.poss < 45:
        continue
    i, j = idx[r.team_id], idx[r.opp]
    pace.setdefault(i, []).append(r.poss); pace.setdefault(j, []).append(r.poss)
    e = 100 * r.pts / r.poss - MU - (0 if neutral.get(r.game_id) else 1.6 if r.home_away == "home" else -1.6)
    w = 1 / 13.0 ** 2
    A[i, i] += w; A[N + j, N + j] += w; A[i, N + j] += w; A[N + j, i] += w; y[i] += w * e; y[N + j] += w * e
z = np.linalg.solve(A, y)
OFF, DEF = z[:N], -z[N:]          # points per 100 better than average, on each end
OFF -= OFF.mean(); DEF -= DEF.mean()
EM = OFF + DEF

# ---- players ----
def season(y, em):
    """Per-player totals and a rating in points per 100 above an average player, tied to his team's strength."""
    b = boxes[y]; b = b[b.minutes > 0]
    b = b[b.opponent_team_id.isin(idx) & b.team_id.isin(idx)]
    a = b.groupby(["athlete_id", "team_id"])[STATS + ["minutes", "offensive_rebounds", "fouls"]].sum().reset_index()
    a["gp"] = b.groupby(["athlete_id", "team_id"]).size().values
    gs = (a.points + 0.4 * a.field_goals_made - 0.7 * a.field_goals_attempted - 0.4 * (a.free_throws_attempted - a.free_throws_made)
          + 0.7 * a.offensive_rebounds + 0.3 * (a.rebounds - a.offensive_rebounds) + a.steals + 0.7 * a.assists + 0.7 * a.blocks
          - 0.4 * a.fouls - a.turnovers)
    a["g40"] = 40 * gs / a.minutes
    tm = a.groupby("team_id").apply(lambda d: np.average(d.g40, weights=d.minutes), include_groups=False)
    tot = a.groupby("team_id").minutes.sum()
    tg = b.groupby("team_id").game_id.nunique()
    a["share"] = a.minutes / a.team_id.map(tg) / 40
    a["d"] = (a.g40 - a.team_id.map(tm)) * a.minutes / (a.minutes + 130)
    a["use"] = a.share.clip(0, .85)
    raw = .5 * a.d + 6 * (a.use - .5)                      # coaches play better players more, and that is information
    a["raw"] = raw
    c = a.groupby("team_id").apply(lambda d: np.average(d.raw, weights=d.minutes), include_groups=False)
    a["v"] = a.raw - a.team_id.map(c) + a.team_id.map(em) / 5
    return a.set_index("athlete_id")


em27 = {t: EM[i] for t, i in idx.items()}
t26 = torvik(SEASON - 1); m26 = np.mean([o - d for o, d in t26.values()])
em26 = {t: (t26[b][0] - t26[b][1] - m26) if b in t26 else -8 for t, b in zip(x.tid, x.bart_team)}
s27, s26 = season(SEASON, em27), season(SEASON - 1, em26)
s26 = s26[~s26.index.duplicated()]; s27 = s27[~s27.index.duplicated()]

rows = []
for p in ros.itertuples():
    i = idx[p.tid]
    exp = int(p.experience_years) if p.experience_years == p.experience_years else 1
    yr = min(5, max(1, exp, SEASON - first.get(p.aid, SEASON) + 1))
    a = s27.loc[p.aid] if p.aid in s27.index else None
    l = s26.loc[p.aid] if p.aid in s26.index else None
    bench = EM[i] / 5 - 4.5
    ma = a.minutes if a is not None else 0; ml = (l.minutes * .35 if l is not None else 0)
    num = bench * 60 + (a.v * ma if ma else 0) + ((l.v + .9) * ml if ml else 0)
    v = num / (60 + ma + ml)
    rows.append(dict(p=p, i=i, yr=yr, v=v, a=a, l=l, m=(a.minutes if a is not None else 0)))
# Skills: percentiles among men who play, moved toward the player's overall level
def rate(r, f):
    n = w = 0.0
    for s, k in ((r["a"], 1), (r["l"], .5)):
        if s is not None and s.minutes > 0:
            n += k * f(s); w += k * s.minutes
    return (n, w)
SK = {"in": lambda s: 2 * (s.field_goals_made - s.three_point_field_goals_made) - .6 * (s.field_goals_attempted - s.three_point_field_goals_attempted) + .3 * s.free_throws_attempted,
      "three": lambda s: 3 * s.three_point_field_goals_made - .75 * s.three_point_field_goals_attempted,
      "pass": lambda s: s.assists - .35 * s.turnovers,
      "reb": lambda s: s.rebounds + .5 * s.offensive_rebounds,
      "def": lambda s: 1.3 * s.steals + 1.2 * s.blocks - .12 * s.fouls}
for k, f in SK.items():
    z = [rate(r, f) for r in rows]
    mu = sum(n for n, w in z) / sum(w for n, w in z)
    val = np.array([(n + mu * 180) / (w + 180) for n, w in z])
    if k == "def":
        val = val + np.array([DEF[r["i"]] for r in rows]) * .0009
    q = pd.Series(val).rank(pct=True).values
    for r, u in zip(rows, q):
        r[k] = u
ovr = lambda v: 70 + 2.25 * v      # engine.js turns it back with the same numbers
out = [[] for _ in range(N)]
for r in rows:
    p, a, v = r["p"], r["a"], r["v"]
    o = ovr(v)
    sk = [int(round(min(99, max(25, .5 * o + .5 * (38 + 60 * r[k]))))) for k in SK]
    pos = {"PG": "G", "SG": "G", "SF": "F", "PF": "F"}.get(p.position_abbreviation, p.position_abbreviation)
    pos = pos if pos in "GFC" else "G"
    st = [int(a.gp), int(a.minutes)] + [int(a[c]) for c in STATS] if a is not None else 0
    lb = re.match(r"\d+", str(p.weight))
    out[r["i"]].append([int(p.aid), p.display_name, pos, inches(p.height) or 77, int(lb[0]) if lb else 0,
                        str(p.jersey) if p.jersey == p.jersey and p.jersey else "", r["yr"],
                        p.birth_place_state if isinstance(p.birth_place_state, str) and len(p.birth_place_state) == 2 else "",
                        round(float(o), 1), sk, st])
for l in out:
    l.sort(key=lambda q: -q[8])

# ---- teams, records and the games left ----
home = sch[~sch.neutral_site.fillna(False).astype(bool)].groupby("home_id").venue_address_state.agg(lambda s: s.mode().iat[0] if len(s.mode()) else "")
col = ros.groupby("tid")[["team_color", "team_alternate_color"]].first()
pre = {y: torvik(y) for y in range(2023, 2027)}
teams = []
cf = list(CONFS)
for i, t in x.iterrows():
    hist = [(pre[y][t.bart_team][0] - pre[y][t.bart_team][1]) for y in pre if t.bart_team in pre[y]] or [-15]
    pres = .25 * EM[i] + .75 * float(np.mean(hist))
    c = col.loc[t.tid]
    teams.append(dict(id=int(t.tid), ab=t.espn_abbreviation, n=t.espn_short_name, m=t.espn_mascot, c=cf.index(t.espn_conference),
                      c1="#" + (c.team_color if isinstance(c.team_color, str) and len(c.team_color) == 6 else "44546a"), c2="#" + (c.team_alternate_color if isinstance(c.team_alternate_color, str) and len(c.team_alternate_color) == 6 else "ffffff"),
                      st=str(home.get(t.tid, "")), o=round(float(OFF[i]), 1), d=round(float(DEF[i]), 1), pr=round(pres, 1),
                      pace=round(float(np.mean(pace.get(i, [69]))), 1)))
et = pd.to_datetime(sch.date, utc=True).dt.tz_convert("America/New_York")
sch["day"] = et.dt.strftime("%Y-%m-%d")
done, left = [], []
nd = [[0, 0] for _ in range(N)]      # results against schools outside Division I
for s in sch.itertuples():
    h, a = idx.get(s.home_id), idx.get(s.away_id)
    if h is None and a is None:
        continue
    fin = s.status_type_name == "STATUS_FINAL"
    if h is None or a is None:
        if fin:
            i, w = (h, s.home_winner) if h is not None else (a, s.away_winner)
            nd[i][0 if w else 1] += 1
        continue
    n, c = int(bool(s.neutral_site)), int(teams[h]["c"] == teams[a]["c"] and bool(s.conference_competition))
    if fin:
        done.append([s.day, h, a, int(s.home_score), int(s.away_score), n, c])
    elif s.status_type_name == "STATUS_SCHEDULED":
        left.append([s.day, h, a, n, c])
last = max(d[0] for d in done)
left = [g for g in left if g[0] >= last]
d0 = min(d[0] for d in done)
off = lambda s: (pd.Timestamp(s) - pd.Timestamp(d0)).days
# This week's AP poll, from ESPN: [rank, team] in order
with urllib.request.urlopen("https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/rankings", timeout=30) as r:
    ap = next(p for p in json.load(r)["rankings"] if p["name"].startswith("AP"))
at = {t["id"]: i for i, t in enumerate(teams)}
poll = [[x["current"], at[int(x["team"]["id"])]] for x in ap["ranks"]]
data = dict(asOf=last, ap=poll, apDate=ap["date"][:10], d0=d0, confs=[[CONFS[c][0], CONFS[c][1]] for c in cf], teams=teams, nd=nd,
            done=[[off(g[0])] + g[1:] for g in sorted(done)], left=[[off(g[0])] + g[1:] for g in sorted(left)], players=out)
OUT.write_text("window.CBB=" + json.dumps(data, separators=(",", ":"), ensure_ascii=False, allow_nan=False) + ";\n", encoding="utf-8")
print("wrote", OUT, OUT.stat().st_size, "bytes;", len(done), "played,", len(left), "left, through", last)
if "-v" in sys.argv:
    o = np.argsort(-EM)
    print([(teams[i]["n"], round(EM[i], 1)) for i in o[:30]]); print([(teams[i]["n"], round(EM[i], 1)) for i in o[-5:]])
    al = sorted(((q[8], q[1], teams[i]["n"], q[2], q[6], q[9]) for i, l in enumerate(out) for q in l), reverse=True)
    print(*al[:45], sep="\n"); v = np.array([a[0] for a in al]); print(np.percentile(v, [0, 5, 25, 50, 75, 90, 95, 99, 99.8]))
    print("missing state", [t["n"] for t in teams if len(t["st"]) != 2], "colors", [t["n"] for t in teams if len(t["c1"]) != 7 or len(t["c2"]) != 7])
