"""Build per-team player profile files: contract detail, contract summary, bio,
and this season's stats with league rank at the player's position.

Usage (after otc_scrape.py):
    python profiles_build.py [season]

Reads otc.json and otc_detail.json; downloads from nflverse (open data):
  - historical_contracts.parquet: Over The Cap contract summaries, OTC id -> NFL id, bio
  - stats_player_reg_<season>.csv: regular-season player stats
  - players.csv: ESPN player id (or NFL.com image id) for the profile photo
Writes profiles/<TEAM>.json for every team and profiles/meta.json.
"""
import datetime, io, json, pathlib, sys, urllib.error, urllib.request
import pandas as pd

_t = datetime.date.today()
SEASON = int(sys.argv[1]) if len(sys.argv) > 1 else (_t.year if _t.month >= 9 else _t.year - 1)
REL = "https://github.com/nflverse/nflverse-data/releases/download/"
here = pathlib.Path(__file__).parent
outdir = here / "profiles"


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "nfl-cap-tool"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


teams = json.loads((here / "otc.json").read_text(encoding="utf-8"))
detail = json.loads((here / "otc_detail.json").read_text(encoding="utf-8"))
hc = pd.read_parquet(io.BytesIO(fetch(REL + "contracts/historical_contracts.parquet")))
try:
    raw = fetch(REL + "stats_player/stats_player_reg_%d.csv" % SEASON)
except urllib.error.HTTPError:
    # Before week 1 the new season's file may not exist yet: show last season instead
    SEASON -= 1
    raw = fetch(REL + "stats_player/stats_player_reg_%d.csv" % SEASON)
st = pd.read_csv(io.BytesIO(raw), low_memory=False)
weeks = pd.read_csv(io.BytesIO(fetch(REL + "stats_player/stats_player_week_%d.csv.gz" % SEASON)),
                    compression="gzip", usecols=["week", "season_type"], low_memory=False)
through_week = int(weeks[weeks.season_type == "REG"].week.max())

# ---- games played by season, last four seasons (team games: 17, or so far this season)
GP_SEASONS = list(range(SEASON - 3, SEASON + 1))
gp_by = {}
for s in GP_SEASONS:
    try:
        d = st if s == SEASON else pd.read_csv(io.BytesIO(fetch(REL + "stats_player/stats_player_reg_%d.csv" % s)),
                                               usecols=["player_id", "games"], low_memory=False)
    except Exception as e:
        print("no stats for", s, e, file=sys.stderr)
        continue
    for pid, gm in zip(d.player_id, d.games):
        if pd.notna(gm):
            gp_by.setdefault(pid, {})[s] = int(gm)
try:
    tw = pd.read_csv(io.BytesIO(fetch(REL + "stats_player/stats_player_week_%d.csv.gz" % SEASON)),
                     compression="gzip", usecols=["week", "season_type", "team"], low_memory=False)
    tw = tw[tw.season_type == "REG"]
    team_games_now = tw.groupby("team").week.nunique().to_dict()
except Exception:
    team_games_now = {}


# ---- Practice squad and other non-active players have no position on Over The Cap: take nflverse's
POSMAP = {"ED": "EDGE"}
pos_of = {}
for r in hc.sort_values("year_signed").itertuples():
    if isinstance(r.position, str) and r.position:
        pos_of[str(r.otc_id)] = POSMAP.get(r.position, r.position)
fixed = 0
for t in teams.values():
    for row in t["pl"]:
        if row[1] == "?" and row[4] in pos_of:
            row[1] = pos_of[row[4]]; fixed += 1
(here / "otc.json").write_text(json.dumps(teams, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print("positions filled from nflverse:", fixed, "still unknown:",
      sum(1 for t in teams.values() for row in t["pl"] if row[1] == "?"), file=sys.stderr)

# ---- contract summary + bio, by Over The Cap id (current deal = newest active row)
hc = hc[hc.is_active].sort_values("year_signed")
summary, gsis_of = {}, {}
for r in hc.itertuples():
    oid = str(r.otc_id)
    kind = None
    hist = r.contract_history if r.contract_history is not None else []
    for c in hist:
        if c.get("status") == "Active":
            kind = c.get("contract_type")
    draft = None
    if pd.notna(r.draft_year):
        draft = [int(r.draft_year), int(r.draft_round) if pd.notna(r.draft_round) else None,
                 int(r.draft_overall) if pd.notna(r.draft_overall) else None, r.draft_team]
    past = []
    for c in hist:
        if not c.get("year_signed"):
            continue
        num = lambda v: round(float(v), 3) if v is not None and v == v else None
        past.append([int(c["year_signed"]), c.get("team") or "", c.get("contract_type") or "",
                     int(c["yrs"]) if c.get("yrs") == c.get("yrs") and c.get("yrs") is not None else None,
                     num(c.get("total")), num(c.get("guarantees")), c.get("status") or ""])
    summary[oid] = {
        "h": past,
        "k": [int(r.years) if pd.notna(r.years) else None, r.value, r.apy, r.guaranteed, int(r.year_signed), kind],
        "b": [v if pd.notna(v) and v else None for v in (r.height, r.weight, r.college)] + [draft,
              str(r.date_of_birth)[:10] if isinstance(r.date_of_birth, str) or pd.notna(r.date_of_birth) else None],
    }
    if isinstance(r.gsis_id, str) and r.gsis_id:
        gsis_of[oid] = r.gsis_id

# ---- position group for ranking: the contract position where we know it, else nflverse's
GROUP = {"QB": "QB", "RB": "RB", "FB": "RB", "WR": "WR", "TE": "TE",
         "LT": "OL", "LG": "OL", "C": "OL", "RG": "OL", "RT": "OL", "OL": "OL",
         "EDGE": "EDGE", "IDL": "IDL", "LB": "LB", "CB": "CB", "S": "S", "K": "K", "P": "P", "LS": "LS"}
NFLV = {"QB": "QB", "RB": "RB", "FB": "RB", "WR": "WR", "TE": "TE", "OT": "OL", "G": "OL", "C": "OL",
        "DE": "EDGE", "OLB": "EDGE", "DT": "IDL", "NT": "IDL", "DL": "IDL", "LB": "LB", "ILB": "LB", "MLB": "LB",
        "CB": "CB", "DB": "S", "SAF": "S", "S": "S", "FS": "S", "SS": "S", "K": "K", "P": "P", "LS": "LS"}
group_of_gsis = {}
for abbr, t in teams.items():
    for row in t["pl"]:
        name, pos, c, thru, oid = row[:5]
        g = gsis_of.get(oid)
        if g and pos in GROUP:
            group_of_gsis[g] = GROUP[pos]
st["grp"] = [group_of_gsis.get(g) or NFLV.get(p) for g, p in zip(st.player_id, st.position)]
st = st.fillna(0)

# ---- stat lines per group: (label, column or function, decimals, qualifier, rank?)
def col(c):
    return lambda d: d[c]
tackles = lambda d: d.def_tackles_solo + d.def_tackles_with_assist + d.def_tackle_assists
DEF_ROWS = {
    "tk": ("Tackles", tackles, 0), "sk": ("Sacks", col("def_sacks"), 1), "tfl": ("Tackles for loss", col("def_tackles_for_loss"), 0),
    "qbh": ("QB hits", col("def_qb_hits"), 0), "int": ("Interceptions", col("def_interceptions"), 0),
    "pd": ("Passes defended", col("def_pass_defended"), 0), "ff": ("Forced fumbles", col("def_fumbles_forced"), 0),
}
SETS = {
    "QB": [("Passing yards", col("passing_yards"), 0, None), ("Passing TDs", col("passing_tds"), 0, None),
           ("Completion %", lambda d: 100 * d.completions / d.attempts.where(d.attempts > 0), 1, lambda d: d.attempts >= 150),
           ("Interceptions", col("passing_interceptions"), 0, "norank"), ("Rushing yards", col("rushing_yards"), 0, None)],
    "RB": [("Rushing yards", col("rushing_yards"), 0, None), ("Rushing TDs", col("rushing_tds"), 0, None),
           ("Yards per carry", lambda d: d.rushing_yards / d.carries.where(d.carries > 0), 1, lambda d: d.carries >= 75),
           ("Receptions", col("receptions"), 0, None), ("Receiving yards", col("receiving_yards"), 0, None)],
    "WR": [("Receptions", col("receptions"), 0, None), ("Receiving yards", col("receiving_yards"), 0, None),
           ("Receiving TDs", col("receiving_tds"), 0, None), ("Targets", col("targets"), 0, None),
           ("Yards per catch", lambda d: d.receiving_yards / d.receptions.where(d.receptions > 0), 1, lambda d: d.receptions >= 25)],
    "K": [("Field goals made", col("fg_made"), 0, None),
          ("Field goal %", lambda d: 100 * d.fg_made / d.fg_att.where(d.fg_att > 0), 1, lambda d: d.fg_att >= 10),
          ("Longest field goal", col("fg_long"), 0, None), ("Extra points made", col("pat_made"), 0, None)],
    "P": [("Punts", col("pt_att"), 0, None),
          ("Gross average", lambda d: d.pt_yards / d.pt_att.where(d.pt_att > 0), 1, lambda d: d.pt_att >= 20),
          ("Net average", lambda d: d.pt_net_yards / d.pt_att.where(d.pt_att > 0), 1, lambda d: d.pt_att >= 20),
          ("Inside the 20", col("pt_inside_20"), 0, None)],
}
SETS["TE"] = SETS["WR"]
for g, keys in {"EDGE": ["sk", "qbh", "tfl", "tk", "ff"], "IDL": ["sk", "tk", "tfl", "qbh", "ff"],
                "LB": ["tk", "sk", "tfl", "int", "pd", "ff"], "CB": ["int", "pd", "tk", "tfl", "ff"],
                "S": ["tk", "int", "pd", "tfl", "sk"]}.items():
    SETS[g] = [DEF_ROWS[k] + (None,) for k in keys]

stats = {}
for g, rows in SETS.items():
    d = st[st.grp == g]
    if d.empty:
        continue
    lines = {pid: [] for pid in d.player_id}
    for label, fn, dec, qual in rows:
        v = fn(d).astype(float)
        ok = v.notna() & (v > 0)
        if callable(qual):
            ok &= qual(d)
        rank = v.where(ok).rank(ascending=False, method="min")
        tie = rank.map(rank[ok].value_counts()).fillna(0) > 1
        # Per game, for counting stats only: ranked among players with enough games to compare
        pg = v / d.games.where(d.games > 0)
        pok = ok & (d.games >= max(4, int(0.4 * through_week)))
        pgr = pg.where(pok).rank(ascending=False, method="min")
        pgt = pgr.map(pgr[pok].value_counts()).fillna(0) > 1
        counting = not callable(qual)
        for pid, val, rk, ti, q, pv, prk, pti in zip(d.player_id, v, rank, tie, ok, pg, pgr, pgt):
            if pd.isna(val):
                val = 0
            rk = int(rk) if (pd.notna(rk) and qual != "norank") else 0
            line = [label, round(float(val), dec) if dec else int(round(val)), rk, 1 if (ti and rk) else 0]
            if counting and pd.notna(pv):
                prk = int(prk) if (pd.notna(prk) and qual != "norank") else 0
                line += [round(float(pv), 2), prk, 1 if (pti and prk) else 0]
            lines[pid].append(line)
    for pid, gm in zip(d.player_id, d.games):
        stats[pid] = {"g": int(gm), "t": lines[pid]}
games = dict(zip(st.player_id, st.games.astype(int)))

# ---- photo: ESPN player id where there is one, else NFL.com's image id. If the list can't be read, keep last week's
photo = {}
try:
    pl = pd.read_csv(io.BytesIO(fetch(REL + "players/players.csv")), low_memory=False)
    by_gsis = {}
    for g, o, e, h in zip(pl.gsis_id, pd.to_numeric(pl.otc_id, errors="coerce"), pd.to_numeric(pl.espn_id, errors="coerce"), pl.headshot):
        pic = str(int(e)) if pd.notna(e) else h.rsplit("/", 1)[-1] if isinstance(h, str) and "/upload/" in h and "/league/" in h else None
        if pic:
            by_gsis[g] = pic
            if pd.notna(o):
                photo[str(int(o))] = pic
    for oid, g in gsis_of.items():
        if g in by_gsis:
            photo.setdefault(oid, by_gsis[g])
except Exception as e:
    print("no photo list:", e, file=sys.stderr)
    for f in outdir.glob("*.json"):
        if f.stem != "meta":
            photo.update({k: v["i"] for k, v in json.loads(f.read_text(encoding="utf-8")).items() if v.get("i")})

# ---- write one file per team
outdir.mkdir(exist_ok=True)
found = 0
for abbr, t in teams.items():
    out = {}
    for row in t["pl"]:
        name, pos, c, thru, oid = row[:5]
        prof = {"d": detail.get(abbr, {}).get(oid, {})}
        prof.update(summary.get(oid, {}))
        g = gsis_of.get(oid)
        if g in gp_by:
            team = None
            prof["gp"] = [[s, gp_by[g][s]] for s in GP_SEASONS if s in gp_by[g]]
        if g in stats:
            prof["s"] = stats[g]; found += 1
        elif g in games:
            prof["s"] = {"g": games[g], "t": []}; found += 1
        if oid in photo:
            prof["i"] = photo[oid]
        out[oid] = prof
    (outdir / (abbr + ".json")).write_text(json.dumps(out, separators=(",", ":"), ensure_ascii=False, allow_nan=False), encoding="utf-8")
(outdir / "meta.json").write_text(json.dumps({"season": SEASON, "week": through_week, "tg": team_games_now}), encoding="utf-8")

total = sum(len(t["pl"]) for t in teams.values())
print("profiles:", total, "with %d stats:" % SEASON, found, "through week", through_week)
assert found > total * 0.4, "too few players matched to stats"
