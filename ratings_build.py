"""Rate every player from 40 to 99 for how good he is right now.

Players in madden.json (Electronic Arts' ratings, used with its permission; see madden_build.py) get their Madden rating
and skills. Everyone else on a roster gets the estimate below, moved onto Madden's scale at his position.

The estimate, where 70 is an average starter:
Two views are mixed. One is learned from past seasons: which ratings, stats, snaps and honors went with a good
rating the year after. The other is what the league would pay him (contract_model.py). Age is set to 27 for
everyone in both, because growth and decline are played out in My GM, not baked into the rating.

ratings_base.json holds the 2022-2025 player ratings from github.com/sumeru-26/NFL-Ratings
(MIT license, licenses/NFL-Ratings-LICENSE.txt), themselves built from nflverse data.

Usage (after contract_model.py): python ratings_build.py       writes ratings.json
ratings.json: {"season", "skills": {position: [names]}, "r": {otc id: [overall, 1 if mostly a guess, [skills]]}}
"""
import json, pathlib, warnings
from concurrent.futures import ThreadPoolExecutor
import numpy as np, pandas as pd
from sklearn.isotonic import IsotonicRegression
from sklearn.linear_model import RidgeCV
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
import contract_model as cm
warnings.filterwarnings("ignore")
here = pathlib.Path(__file__).parent

# The skills shown for each position: name in the source, name on the page
SKILLS = {
    "QB": [("short_accuracy", "Short accuracy"), ("deep_accuracy", "Deep accuracy"), ("arm_strength", "Arm strength"), ("processing", "Processing"), ("pocket_presence", "Pocket presence")],
    "RB": [("vision", "Vision"), ("power", "Power"), ("elusiveness", "Elusiveness"), ("receiving_hands", "Hands"), ("ball_security", "Ball security")],
    "WR": [("route_running", "Route running"), ("release", "Release"), ("hands", "Hands"), ("deep_threat", "Deep threat"), ("yac", "After the catch")],
    "TE": [("route_running", "Route running"), ("release", "Release"), ("hands", "Hands"), ("contested_catch", "Contested catch"), ("run_blocking", "Run blocking")],
    "OL": [("pass_blocking", "Pass blocking"), ("run_blocking", "Run blocking"), ("anchor", "Anchor"), ("awareness", "Awareness")],
    "EDGE": [("pass_rush", "Pass rush"), ("speed_rush", "Speed rush"), ("run_defense", "Run defense"), ("block_shedding", "Block shedding"), ("tackling", "Tackling")],
    "DL": [("pass_rush", "Pass rush"), ("power_rush", "Power rush"), ("run_defense", "Run defense"), ("block_shedding", "Block shedding"), ("tackling", "Tackling")],
    "LB": [("run_fit", "Run fit"), ("pursuit", "Pursuit"), ("zone_coverage", "Coverage"), ("blitz", "Blitz"), ("tackling", "Tackling")],
    "CB": [("man_coverage", "Man coverage"), ("press", "Press"), ("zone_coverage", "Zone coverage"), ("recovery_speed", "Recovery speed"), ("tackling", "Tackling")],
    "S": [("range", "Range"), ("zone_coverage", "Zone coverage"), ("man_coverage", "Man coverage"), ("run_support", "Run support"), ("tackling", "Tackling")],
}
SRC = {"OT": "OL", "IOL": "OL", "IDL": "DL", "FB": "RB"}
# Starters in the league at each position group: the average of the best this many is a 70
N = {"QB": 32, "RB": 32, "FB": 12, "WR": 96, "TE": 32, "OT": 64, "IOL": 96, "EDGE": 64, "IDL": 64, "LB": 64, "CB": 96, "S": 64, "K": 32, "P": 32, "LS": 32}
# Share of the rating that comes from contract value; more where public stats say little
VALUE = {"OT": .8, "IOL": .8, "LB": .8}
AGES = ["age", "age2", "exp"]
USE = ["r0", "r1", "r2", "hr0", "hr1", "hr2", "mavg_1", "mavg_2", "mavg_3", "mavg_w", "m0_1", "m1_1", "m2_1", "m3_1", "m4_1", "tot_1", "tot_2",
       "x_qbr_total_1", "x_qbr_total_2", "x_avg_separation_1", "x_rush_yards_over_expected_per_att_1", "lpick", "h_1", "h_2", "h_3", "h_sum"] + AGES


def to40_99(t, n):
    """Ratings from scores: the average of the best n is 70 and the very best lands in the mid to high 90s"""
    t = np.asarray(t, float); top = np.sort(t)[::-1][:n]; mean = top.mean(); up = max(top[0] - mean, 1e-6)
    k = min(17 / max(top.std(), 1e-6), 28 / up)
    # Below the pivot, spread players so the average starter stays at 70 and the 3rd percentile lands at 42
    over, under = k * np.clip(top - mean, 0, None).mean(), np.clip(mean - top, 0, None).mean()
    low = min(k, max(28 - over, 5) / max(mean - np.quantile(t, .03) - under, 1e-6))
    f = lambda x: np.where(x > mean, k, low) * (x - mean)
    return np.clip(np.round(70 + f(t) - f(top).mean()), 40, 99).astype(int)


def healthy(F):
    """Missed time isn't lost ability: an established starter is judged on his share of the snaps in games he played,
    or on the season before if he hardly played at all"""
    F = F.copy(); was = F[["tot_2", "tot_3"]].fillna(0).max(axis=1) >= .4; some = F.gp_1.fillna(0) >= .2
    old = F.tot_1.fillna(0); new = np.where(some, F.pct_1.fillna(0), F[["tot_2", "tot_3"]].fillna(0).max(axis=1) * .9)
    new = np.where(was, np.maximum(old, new), old); up = new > old + .05
    F["tot_1"] = np.where(up, new, F.tot_1); F["tot_w"] = F.tot_w.fillna(0) + .5 * np.where(up, new - old, 0); F["prod"] = F.mavg_w * F.tot_w
    F["snapsum"] = F[["tot_1", "tot_2", "tot_3"]].sum(axis=1); F["gp_1"] = np.where(up, F.gp_1.clip(lower=.9), F.gp_1)
    for c in ("st_1", "late_1"):
        F[c] = np.where(up, np.maximum(F[c].fillna(0), new), F[c])
    F["st_w"] = np.where(up, np.maximum(F.st_w.fillna(0), new), F.st_w); return F


def build(season):
    paths = ["contracts/historical_contracts.parquet", "players/players.csv"] + [f"pfr_advstats/advstats_season_{k}.csv" for k in ("def", "rec", "rush", "pass")]
    paths += ["nextgen_stats/ngs_receiving.csv.gz", "nextgen_stats/ngs_rushing.csv.gz", "combine/combine.csv", "espn_data/qbr_season_level.csv"]
    paths += [f"snap_counts/snap_counts_{y}.csv" for y in range(2013, season + 1)] + [f"stats_player/stats_player_reg_{y}.csv" for y in range(2012, season + 1)]
    with ThreadPoolExecutor(8) as ex:
        cm.BLOB.update(zip(paths, ex.map(cm.fetch, paths)))
    b, c, S, A, T = cm.load(season); sea = cm.seasons(b, S, A, T); lv = cm.market(c, b); H = cm.honors(b, c)
    prep = lambda k: cm.tracking(cm.addhon(cm.extra(k), H), b)
    ok = lambda X: X[X.g.notna() & (X.g != "LS") & X.l15.notna()].reset_index(drop=True)
    base = json.loads((here / "ratings_base.json").read_text(encoding="utf-8"))
    oid = b.dropna(subset=["gsis"]).drop_duplicates("gsis", keep="last").set_index("gsis").otc_id
    past = {int(y): {int(oid[g]): v for g, v in d.items() if g in oid.index} for y, d in base.items()}

    # What was known at the end of each season, and how he rated the year after
    D = []
    for y in range(2022, season + 1):
        F = cm.early(ok(prep(cm.frame(pd.DataFrame({"otc_id": sea[sea.season.isin([y, y - 1])].otc_id.unique(), "Y": y + 1}), b, c, sea, lv))))
        for l in (0, 1, 2):
            F[f"r{l}"] = [past.get(y - l, {}).get(int(i), (0, np.nan))[1] for i in F.otc_id]; F[f"hr{l}"] = F[f"r{l}"].notna() * 1.
        F["nxt"] = [past.get(y + 1, {}).get(int(i), (0, np.nan))[1] for i in F.otc_id]
        F["y"] = y; F["lpick"] = np.log(F.pick); F["age2"] = (F.age - 26) ** 2; D.append(F)
    D = pd.concat(D, ignore_index=True); now = D.y == season
    fit = healthy(D[now])[D.columns]; D.loc[now, D.columns] = fit; L = fit.copy(); L["p"] = 0.
    # The source has no ratings for a season still being played. Learning from them anyway would treat everyone's season as
    # average, so leave them out and let this season's stats and snaps count (backtest 2022-2024: closer in every year)
    use = USE if D.hr0[now].mean() > .2 else [u for u in USE if u not in ("r0", "hr0")]
    for g, d in D.groupby("g"):
        if g in ("ST", "FB"):
            continue
        X = d[use].astype(float); X = X.fillna(X.mean()).fillna(0); t = d.nxt.notna(); Z = X[d.y == season].copy()
        for a in AGES:
            Z[a] = X[a].mean()
        L.loc[Z.index, "p"] = make_pipeline(StandardScaler(), RidgeCV([10, 30, 100, 300, 1000])).fit(X[t], d.nxt[t]).predict(Z)

    # What he would be paid if he were 27
    tg = cm.targets(c)[["otc_id", "Y", "type", "yrs", "share", "apy", "gtd"]]
    X = cm.early(ok(prep(cm.frame(tg[["otc_id", "Y"]], b, c, sea, lv).merge(tg, on=["otc_id", "Y"]))))
    F = L.copy(); F["type"] = "UFA"; F["age"] = 27.; F["exp"] = F.exp.clip(5, 7); F["yng"] = 0.
    p, _ = cm.model(X, F); L["v"] = np.log(p / L.l15.values)

    z = lambda s: (s - s.mean()) / (s.std() or 1)
    L["pz"] = L.groupby("g").p.transform(z).fillna(0); L["vz"] = L.groupby("g").v.transform(z)
    seen = ((L.tot_1.fillna(0) + L.tot_2.fillna(0)) / .8).clip(upper=1)          # little playing time: lean on value
    w = 1 - (1 - L.g.map(VALUE).fillna(.6)) * seen; w[L.g.isin(["ST", "FB"])] = 1
    L["t"] = w * L.vz + (1 - w) * L.pz
    L["guess"] = ((L.tot_1.fillna(0) + L.tot_2.fillna(0) + L.tot_3.fillna(0) < .25) & ~L.g.isin(["ST"])).astype(int)

    # Everyone on a roster. Players without a season to go on are placed by their estimated price
    O = json.loads((here / "otc.json").read_text(encoding="utf-8")); E = json.loads((here / "estimates.json").read_text(encoding="utf-8"))["e"]
    grp = lambda pos: pos if pos in ("K", "P", "LS") else cm.G.get(pos)
    P = pd.DataFrame([(str(r[4]), grp(r[1])) for t in O.values() for r in t["pl"]], columns=["id", "g"]).drop_duplicates("id")
    P = P.merge(L.assign(id=L.otc_id.astype(int).astype(str))[["id", "t", "guess"]].drop_duplicates("id"), on="id", how="left")
    P["e"] = [np.log(E[i][0]) if i in E else np.log(.003) for i in P.id]; out = {}
    for g, d in P.groupby("g"):
        d = d.copy(); h = d.t.notna()
        if g == "LS" or h.sum() < 8:
            d["t"], d["guess"] = d.e, 0
        elif (~h).any():
            d.loc[~h, "t"] = IsotonicRegression(out_of_bounds="clip").fit(d.e[h], d.t[h]).predict(d.e[~h]); d["guess"] = d.guess.fillna(1)
        for i, o, q in zip(d.id, to40_99(d.t, N[g]), d.guess):
            out[i] = [int(o), int(q), skills(int(i), g, o, past, season)]
    # How much each quarterback runs: rushing yards a game over three seasons, the latest counting most
    f = pd.concat([pd.read_csv(cm.get(f"stats_player/stats_player_reg_{y}.csv"), low_memory=False).assign(w=w) for y, w in ((season, 3), (season - 1, 2), (season - 2, 1))])
    f = f[(f.position == "QB") & (f.attempts.fillna(0) >= 20)]; f = f.assign(id=f.player_id.map(oid), yd=f.w * f.rushing_yards.fillna(0), gm=f.w * f.games).dropna(subset=["id"]).groupby("id")[["yd", "gm"]].sum()
    run = {str(int(i)): round(float(x.yd / x.gm), 1) for i, x in f.iterrows() if x.gm and str(int(i)) in out}
    names, src = {g: [n for _, n in SKILLS[SRC.get(g, g)]] for g in N if SRC.get(g, g) in SKILLS}, None
    if (here / "madden.json").exists():
        out, names, src = madden(out, dict(zip(P.id, P.g)), json.loads((here / "madden.json").read_text(encoding="utf-8")))
    return {"season": season, "src": src, "skills": names, "run": run, "r": out}


def madden(est, pos, M):
    """Madden's rating where there is one. The rest follow how our estimates line up with Madden's at the position"""
    out = {}
    for g in sorted(set(pos.values())):
        ids = [i for i in est if pos[i] == g]; have = [i for i in ids if i in M["r"]]; k = len(M["skills"].get(g, []))
        f = IsotonicRegression(out_of_bounds="clip").fit([est[i][0] for i in have], [M["r"][i][0] for i in have]) if len(have) > 7 else None
        # What the skills of a player near the bottom of the list look like next to his overall
        low = sorted(have, key=lambda i: M["r"][i][0])[:max(8, len(have) // 3)]; off = [np.mean([M["r"][i][1][j] - M["r"][i][0] for i in low]) for j in range(k)] if low else [0] * k
        for i in ids:
            if i in M["r"]:
                o, s = M["r"][i]; out[i] = [max(40, o), 0, [min(99, max(40, v)) for v in s]]
            else:
                o = float(f.predict([est[i][0]])[0]) if f else est[i][0]; out[i] = [int(np.clip(round(o), 40, 99)), 1, [int(np.clip(round(o + d), 40, 99)) for d in off]]
    return out, M["skills"], M["src"]


def skills(i, g, o, past, season):
    """Strengths and weaknesses around his overall, from up to three seasons; fewer plays means less swing"""
    s = SRC.get(g, g)
    if s not in SKILLS:
        return []
    k = len(SKILLS[s]); num, den = np.zeros(k), np.zeros(k)
    for l, w in ((0, 1), (1, .6), (2, .3)):
        v = past.get(season - l, {}).get(i)
        if v and v[0] == s:
            num += w * np.array(v[3]) * np.array(v[4]); den += w * np.array(v[4])
    z = num / (den + .35); z -= z.mean()
    return [int(x) for x in np.clip(np.round(o + 9 * z), 40, 99)]


def main():
    season = json.loads((here / "profiles" / "meta.json").read_text(encoding="utf-8"))["season"]
    R = build(season)
    if len(R["r"]) < 1500:
        raise SystemExit("only %d players rated; keeping the old file" % len(R["r"]))
    (here / "ratings.json").write_text(json.dumps(R, separators=(",", ":")), encoding="utf-8"); print("rated", len(R["r"]), "players")


if __name__ == "__main__":
    main()
