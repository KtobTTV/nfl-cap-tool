"""Build nhl/data.js: every NHL team, player, contract, pick and game for the hockey GM game.

    python nhl/build_data.py            # downloads the sources to a temp folder first
    python nhl/build_data.py --src DIR  # uses copies already in DIR

Sources (see nhl/README.md for credit and licences):
  contracts, clauses, dead cap, rosters, injuries   github.com/ehlersio/nhl-contracts (CC0)
  stats, player values, schedule, bios              Puck Nightly open data (CC BY 4.0)
  overall ratings, 84 and up                        EA's NHL ratings page, read by ea_ratings.py into ea.json
  draft_history.json, draft_2027.json, picks.json   kept by hand
"""
import argparse, collections, csv, datetime, hashlib, json, pathlib, re, subprocess, tempfile, unicodedata, urllib.request

import numpy as np

HERE = pathlib.Path(__file__).parent
SEASON = "2026-27"
REL = "https://github.com/ehlersio/nhl-contracts/releases/download/contracts/"
REPOS = {"contracts": "https://github.com/ehlersio/nhl-contracts",
         "nightly": "https://github.com/nightlydata-official/nhl-analytics-open-data"}
CAP = 104_000_000
MIN = 850_000

csv.field_size_limit(10**9)


def fetch(dest):
    for name, url in REPOS.items():
        subprocess.run(["git", "clone", "-q", "--depth", "1", url, str(dest / name)], check=True)
    for f in ("contracts", "contract_seasons", "dead_cap", "clauses"):
        urllib.request.urlretrieve(REL + f + ".csv", dest / (f + ".csv"))


def rows(p):
    with open(p, encoding="utf-8") as f:
        return list(csv.DictReader(f))


def jrows(p):
    with open(p, encoding="utf-8") as f:
        return [json.loads(l) for l in f if l.strip()]


def key(name):
    s = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z]", "", s)


def num(x, d=0):
    try:
        return float(x)
    except (TypeError, ValueError):
        return d


def noise(pid, salt, spread):
    """Steady pseudo-random number in -spread..spread for a player, so rebuilds don't reshuffle anyone."""
    h = int(hashlib.md5(f"{pid}{salt}".encode()).hexdigest()[:8], 16) / 0xFFFFFFFF
    return (h * 2 - 1) * spread


def interp(x, pts):
    if x <= pts[0][0]:
        return pts[0][1]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        if x <= x1:
            return y0 + (y1 - y0) * (x - x0) / (x1 - x0)
    return pts[-1][1]


# league rank at a position -> rating
F_SCALE = [(0, 97), (3, 94), (12, 90), (32, 86), (64, 82.5), (96, 80), (160, 76.5), (224, 73.5), (288, 71), (352, 69), (416, 67), (520, 63), (620, 60)]
D_SCALE = [(0, 96), (3, 92.5), (10, 88), (32, 82.5), (64, 78.5), (96, 75.5), (128, 73), (160, 71), (192, 69), (224, 67), (300, 62), (360, 60)]
G_SCALE = [(0, 95), (3, 91), (8, 87.5), (16, 84), (24, 80.5), (32, 77.5), (48, 72.5), (64, 69), (90, 64), (110, 61)]
# The game's own scale -> the number shown, which is EA's. EA bunches players together (its 300th best is an 84), and
# pay and results need them spread out. The points put EA's 300 where the scales above have the league's best 300.
SCALE = [(30, 45), (46, 60), (56, 70), (62, 75), (70, 80), (75.3, 83), (77, 84), (78.5, 85), (80.5, 86), (82.5, 87), (84.4, 88), (86.2, 89),
         (87.6, 90), (88.8, 91), (90, 92), (91.2, 93), (92.4, 94), (93.8, 95), (95.1, 96), (96.2, 97), (97.2, 98), (98.2, 99)]
# overall pick -> the rating a pick there tends to top out at
PICK_POT = [(1, 92), (2, 89), (3, 88), (5, 86), (10, 82.5), (16, 80), (24, 78), (32, 76.5), (50, 74), (75, 71.5), (100, 70), (150, 67.5), (224, 65)]
# share of the cap that a rating is paid on the open market
PAY = [(66, .0083), (68, .0095), (70, .0125), (72, .017), (74, .023), (76, .031), (78, .040), (80, .050), (82, .061), (84, .072), (86, .083), (88, .095), (90, .108), (92, .122), (94, .137), (96, .155), (99, .18)]


def use_ea(P):
    """EA's rating for everyone it publishes. The rest keep their order and fill the places left below 84."""
    d = json.loads((HERE / "ea.json").read_text(encoding="utf-8"))
    back, spots = [(b, a) for a, b in SCALE], sorted((p["ov"] for p in P), reverse=True)
    name, side = collections.defaultdict(list), lambda x: x if x in "DG" else "F"
    for p in P:
        name[key(p["n"])].append(p)
        name[key(p["n"].split(" ", 1)[-1])].append(p)
    done, miss = set(), []

    def move(p, ov):
        old, p["ov"] = p["ov"], ov
        p["pot"] = min(98.2, max(ov + .5, p["pot"] + .6 * (ov - old))) if p["age"] < 25.5 else ov

    for n, t, pos, v in d["r"]:
        # his full name, or his last name on the same team when EA spells the first one another way
        c = [p for p in name[key(n)] if side(p["pos"]) == side(pos)]
        c = [p for p in c if p["t"] == t] or c if len(c) > 1 else c
        c = c or [p for p in name[key(n.split(" ", 1)[-1])] if p["t"] == t and side(p["pos"]) == side(pos) and p["n"][0] == n[0]]
        if len(c) != 1 or c[0]["id"] in done:
            miss.append(f"{n} {t} {v}")
            continue
        done.add(c[0]["id"])
        move(c[0], interp(v, back))
    if len(done) < len(d["r"]) * .95:
        raise SystemExit(f"only {len(done)} of EA's players matched: {miss}")
    rest = sorted((p for p in P if p["id"] not in done), key=lambda p: -p["ov"])
    for p, ov in zip(rest, spots[len(done):]):
        move(p, min(76, ov))
    print(f"{d['src']}: {len(done)} of {len(d['r'])} matched; not matched: {', '.join(miss) or 'nobody'}")
    return {"src": d["src"], "read": d["read"], "n": len(done)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src")
    a = ap.parse_args()
    src = pathlib.Path(a.src) if a.src else pathlib.Path(tempfile.mkdtemp())
    if not a.src:
        fetch(src)
    raw, nd = src / "contracts" / "data" / "raw", src / "nightly" / "data"

    roster = {r["player_id"]: r for r in jrows(raw / "players.jsonl") if r.get("player_id")}
    seasons = collections.defaultdict(dict)
    for r in jrows(raw / "player_seasons.jsonl"):
        seasons[r["player_id"]][r["season"]] = r
    bio = {int(r["player_id"]): r for r in rows(nd / "players.csv")}
    val = {int(r["player_id"]): r for r in rows(nd / "player-value.csv")}
    sk = {int(r["player_id"]): r for r in rows(nd / "skaters.csv")}
    gl = {int(r["player_id"]): r for r in rows(nd / "goalies.csv")}
    career = {int(r["player_id"]): r for r in rows(nd / "era-adjusted-careers.csv")}

    # contracts by player
    cons = collections.defaultdict(list)
    for c in rows(src / "contracts.csv"):
        if c["player_id"] and c["contract_type"] != "PTO" and c["start_season"] and c["end_season"] and c["end_season"] >= SEASON:
            cons[int(c["player_id"])].append(c)
    cs = collections.defaultdict(dict)
    for r in rows(src / "contract_seasons.csv"):
        cs[r["contract_key"]][r["season"]] = r
    clause = collections.defaultdict(list)
    for r in rows(src / "clauses.csv"):
        clause[r["contract_key"]].append(r)
    dead, kept = collections.defaultdict(list), collections.defaultdict(dict)
    dc = collections.defaultdict(dict)
    for r in rows(src / "dead_cap.csv"):
        amt = int(num(r["cap_hit_usd"]))
        if r["season"] >= SEASON and amt:
            y = int(r["season"][:4])
            dc[(r["team"], r["kind"], r["player_name"])][y] = amt
            if r["kind"] == "retained" and r["player_id"]:
                k = kept[int(r["player_id"])]
                k[y] = k.get(y, 0) + amt
    for (t, kind, n), ys in dc.items():
        dead[t].append({"n": n, "k": "R" if kind == "retained" else "B", "y": ys})

    hurt = {}
    for r in jrows(raw / "espn_injuries.jsonl"):
        if r["ended_at"]:
            continue
        d = r["raw"].get("details") or {}
        if d.get("returnDate"):
            hurt[key(r["athlete_name"])] = [d["returnDate"], (d.get("type") or "Undisclosed").lower()]

    hist = {}
    for yr, s in json.loads((HERE / "draft_history.json").read_text(encoding="utf-8")).items():
        for i, x in enumerate(s.split(";"), 1):
            if x:
                n, pos = x.rsplit(" ", 1)
                hist[key(n)] = (int(yr), i, pos)

    # ---- one record per player
    P = []
    today = datetime.date.today()
    for pid, r in roster.items():
        b, ss = bio.get(pid, {}), seasons.get(pid, {})
        last = ss[max(ss)] if ss else {}
        h = hist.get(key(r["full_name"]))
        pos = b.get("position") or last.get("position") or (h[2] if h else "")
        if not pos and pid not in cons:
            continue   # an unsigned late pick nobody has ranked
        born = b.get("birth_date") or last.get("birth_date") or ""
        if not born and h:
            born = f"{h[0]-18}-{'03' if noise(pid,'b',1) > 0 else '07'}-15" if h[2] else ""
        P.append({"id": pid, "n": r["full_name"], "t": r["team"], "pos": pos, "b": born, "sh": b.get("shoots_catches", ""),
                  "no": int(num(b.get("number"))), "c": b.get("birth_country", ""), "ht": int(num(b.get("height_in"))),
                  "wt": int(num(b.get("weight_lb"))), "nhl": r["kind"] == "roster", "ns": len(ss), "h": h})
    # position for signed prospects with none on record, from the signing notes
    claims = collections.defaultdict(str)
    if any(not p["pos"] for p in P):
        for r in jrows(raw / "espn_transactions.jsonl"):
            for m in re.finditer(r"\b(LW|RW|C|D|G|F)s? ([A-Z][\w.'’\-]+ [A-Z][\w.'’\-]+)", json.dumps(r, ensure_ascii=False)):
                claims[key(m.group(2))] = m.group(1)
    for p in P:
        if not p["pos"]:
            p["pos"] = {"LW": "L", "RW": "R", "F": "C"}.get(claims[key(p["n"])], claims[key(p["n"])])
    drop = [p["n"] for p in P if not p["pos"]]
    P = [p for p in P if p["pos"]]
    for p in P:
        if p["pos"] == "F":
            p["pos"] = "C"

    # ---- contracts
    def price(ov):
        return max(MIN, interp(ov, PAY) * CAP)

    for p in P:
        pid = p["id"]
        chain = sorted(cons.get(pid, []), key=lambda c: (c["start_season"], c["signed_at"]))
        yrs, info = {}, None
        for c in chain:
            cap = num(c["cap_hit_usd"]) or num(c["aav_usd"]) or (num(c["total_usd"]) / max(1, num(c["term_years"], 1)))
            for y in range(max(2026, int(c["start_season"][:4])), int(c["end_season"][:4]) + 1):
                s = cs[c["contract_key"]].get(f"{y}-{(y+1)%100:02d}", {})
                hit = num(s.get("cap_hit_usd")) or cap
                sal = num(s.get("total_salary_usd")) or hit
                cl = ""
                for k in clause.get(c["contract_key"], []):
                    if (k["season_from"] or "0") <= f"{y}" + "-99" and (k["season_to"] or "9999") >= f"{y}":
                        cl = {"M-NTC": "M"}.get(k["kind"], k["kind"]) if cl != "NMC" else cl
                yrs[y] = [int(hit), int(sal), int(num(s.get("signing_bonus_usd"))), cl]
            info = c
        p["yrs"], p["elc"] = yrs, bool(chain) and chain[0]["contract_type"] == "ELC"
        p["elcEnd"] = int(chain[0]["end_season"][:4]) if p["elc"] else 0
        p["exp"] = (info or {}).get("expiry_status", "")[:3]
        p["tw"] = bool(chain) and chain[0]["one_way"] == "False"
        for y, amt in kept.get(pid, {}).items():
            flags = " ".join(c["flags"] for c in chain)
            if y in yrs and "retained_salary_adjusted" not in flags and yrs[y][0] > amt + 400_000:
                yrs[y][0] -= amt

    # ---- ratings
    def age(p, on=datetime.date(2026, 12, 21)):
        if not p["b"]:
            return None
        b = datetime.date.fromisoformat(p["b"])
        return (on - b).days / 365.25

    for p in P:
        a_ = age(p)
        if a_ is None:
            a_ = 22 + noise(p["id"], "a", 2) if p["elc"] or p["ns"] < 2 else 27 + noise(p["id"], "a", 3)
            p["b"] = (datetime.date(2026, 12, 21) - datetime.timedelta(days=int(a_ * 365.25))).isoformat()
        p["age"] = a_
    med = lambda l: sorted(l)[len(l) // 2]
    # Puck Value prices players under 25 as if entry-level pay were their worth. Learn what production is worth
    # from the veterans, then read the young players' own production off that.
    COLS = ("goals_per_82", "primary_assists_per_82", "secondary_assists_per_82", "ixg_per_82", "toi_min_per_game", "on_ice_xg_diff_per_60")
    fair = {}
    for grp in "FD":
        V = [v for v in val.values() if v["position_group"] == grp]
        T = [v for v in V if 25 <= num(v["age"]) <= 33 and num(v["gp_sample"]) >= 40]
        X = lambda l: np.array([[1] + [num(v[c]) for c in COLS] for v in l])
        w, *_ = np.linalg.lstsq(X(T), np.array([num(v["value_usd"]) / 1e6 for v in T]), rcond=None)
        for v, q in zip(V, X(V) @ w):
            fair[int(v["player_id"])] = max(.6, q)
    for grp, scale in (("F", F_SCALE), ("D", D_SCALE)):
        S = [p for p in P if p["pos"] != "G" and (p["pos"] == "D") == (grp == "D") and (p["id"] in val or p["nhl"])]
        for p in S:
            v = val.get(p["id"])
            hit = p["yrs"].get(2026, [0])[0]
            if v:
                q = num(v["value_usd"]) / 1e6 if p["age"] >= 25 else fair[p["id"]]
                toi = num(v["toi_min_per_game"])
                n = num(v["gp_sample"])
                q += (toi - (15 if grp == "F" else 19)) * .16 + num(v["on_ice_xg_diff_per_60"]) * .5
                n0 = n / (n + 18)
            else:
                q, n0 = .7, .25
            # What the league agreed to pay says something the scoring line doesn't, except on entry-level deals
            pay = min(hit, 13.5e6) / 1e6 * .8 if hit and not p["elc"] else (.9 if q < 3 else q)
            if p["age"] > 33:
                pay = min(pay, q + 1)
            w = .74 if not p["elc"] else .92
            p["q"] = n0 * (w * q + (1 - w) * pay) + (1 - n0) * (.4 if hit < 1.6e6 else .35 * .8 + .65 * min(pay, 7))
        S.sort(key=lambda p: -p["q"])
        for i, p in enumerate(S):
            p["ov"] = interp(i, scale)
    G = [p for p in P if p["pos"] == "G" and (p["nhl"] or p["id"] in gl)]
    for p in G:
        g, hit = gl.get(p["id"]), p["yrs"].get(2026, [0])[0]
        sa = num(g["shots_against"]) if g else 0
        rate = (num(g["gsax"]) / sa * 1000) if sa else -6
        n0 = sa / (sa + 900)
        gp = num(g["gp"]) if g else 0
        pay = min(hit, 10e6) / 1e6
        p["q"] = n0 * rate + (1 - n0) * (pay * 1.6 - 5) + gp * .16 + pay * .35 + (1.5 if p["elc"] and gp > 10 else 0)
    G.sort(key=lambda p: -p["q"])
    for i, p in enumerate(G):
        p["ov"] = interp(i, G_SCALE)

    for p in P:
        h, ag = p.pop("h"), p["age"]
        p["dr"] = h[:2] if h else None
        ped = interp(h[1], PICK_POT) + noise(p["id"], "p", 3.5) if h and h[2] else None
        if "ov" not in p:
            # Nobody has NHL numbers on him: work back from where he was drafted and how old he is
            ped = ped if ped is not None else 66.5 + noise(p["id"], "p", 3.5)
            gap = interp(ag, [(18, 19), (19, 16), (20, 13), (21, 10), (22, 7.5), (23, 5.5), (25, 3), (27, 1)])
            p["ov"], p["pot"] = min(71, max(45, ped - gap + noise(p["id"], "o", 1.5))), ped
        elif ag < 25.5:
            if ped is not None:   # a high pick with a thin record is better than his numbers so far
                p["ov"] = max(p["ov"], ped - interp(ag, [(18, 16), (19, 13), (20, 11), (21, 9), (22, 7.5), (23, 6.5), (25, 6)]))
            grow = p["ov"] + interp(ag, [(18, 13), (19, 11), (20, 9), (21, 7), (22, 5.5), (23, 4), (24, 2.5), (25.5, 1)])
            pot = grow if ped is None else .55 * grow + .45 * max(ped, p["ov"])
            p["pot"] = min(98, max(p["ov"] + .5, pot + noise(p["id"], "p", 1.5)))
        else:
            p["pot"] = p["ov"]
        # goals per point, so scorers score and passers pass
        v = val.get(p["id"])
        if v and num(v["gp_sample"]) > 15:
            g82, a82 = num(v["goals_per_82"]), num(v["primary_assists_per_82"]) + num(v["secondary_assists_per_82"])
            base = .39 if p["pos"] != "D" else .22
            share = (g82 + base * 12) / (g82 + a82 + 12)
        else:
            share = (.39 if p["pos"] != "D" else .22) + noise(p["id"], "g", .07)
        p["gs"] = round(share, 3)

    ea = use_ea(P)

    # deals the sources don't price: use the going rate
    est = 0
    for p in P:
        if not p["yrs"] and p["nhl"]:
            p["yrs"], est = {2026: [int(min(price(p["ov"]), 3e6)), 0, 0, ""]}, est + 1
            p["est"] = 1
        for y, v in p["yrs"].items():
            if not v[0]:
                if p["elc"] and y <= p["elcEnd"]:
                    v[0] = {2026: 1_000_000, 2025: 975_000, 2024: 975_000}.get(p["dr"][0], 950_000) if p["dr"] and p["dr"][1] <= 40 else 900_000
                else:   # an extension is paid for the player he is expected to be
                    v[0] = int(round(max(MIN, price(p["ov"] * .4 + p["pot"] * .6) * (.95 if p["elc"] else .8)), -4))
                p["est"], est = 1, est + 1
            v[0] = max(v[0], MIN) if y == 2026 and not kept.get(p["id"]) else v[0]
            v[1] = v[1] or v[0]

    out = []
    hk = set()
    for p in P:
        yr = sorted(p["yrs"])
        o = {"id": p["id"], "n": p["n"], "t": p["t"], "pos": p["pos"], "b": p["b"], "ov": round(p["ov"], 1), "pot": round(p["pot"], 1),
             "gs": p["gs"], "ns": p["ns"], "nhl": int(p["nhl"])}
        for k in ("sh", "no", "c", "ht", "wt", "est", "dr"):
            if p.get(k):
                o[k] = p[k]
        if yr:
            # [cap hit, pay, signing bonus, clause] a season; runs of the same season are the common case
            o["ct"] = {"s": yr[0], "y": [p["yrs"][y] for y in range(yr[0], yr[-1] + 1) if y in p["yrs"]]}
            if p["elc"]:
                o["ct"]["elc"] = p["elcEnd"]
            if p["tw"]:
                o["ct"]["tw"] = 1
            if p["exp"]:
                o["ct"]["x"] = p["exp"]
        s, g, c = sk.get(p["id"]), gl.get(p["id"]), career.get(p["id"])
        if s and p["pos"] != "G":
            o["st"] = [int(num(s[k])) for k in ("gp", "goals", "assists", "plus_minus", "pp_goals", "shots")]
            o["toi"] = round(num(s["toi_per_game_sec"]))   # seconds a game: who plays on which line
        if g:
            gp, w = int(num(g["gp"])), int(num(g["wins"]))
            o["st"] = [gp, w, int(num(g["shots_against"])), int(num(g["goals_against"]))]
        if c:
            o["cr"] = [int(num(c["gp"])), int(num(c["goals"])), int(num(c["assists"]))]   # through last season
            if c["last_season"] == "20262027" and s:
                o["cr"] = [o["cr"][0] - int(num(s["gp"])), o["cr"][1] - int(num(s["goals"])), o["cr"][2] - int(num(s["assists"]))]
        k = key(p["n"])
        if k in hurt and p["nhl"]:
            o["inj"] = hurt[k]
            hk.add(k)
        out.append(o)

    # ---- schedule: [day, away, home, away goals, home goals, 1 if past regulation]
    teams = json.loads((HERE / "teams.json").read_text(encoding="utf-8"))
    idx = {t: i for i, t in enumerate(teams)}
    sch, day0 = [], None
    for g in sorted(rows(nd / "schedule.csv"), key=lambda g: (g["date"], g["game_id"])):
        if g["game_type"] != "2":
            continue
        d = datetime.date.fromisoformat(g["date"])
        day0 = day0 or d
        x = [(d - day0).days, idx[g["away"]], idx[g["home"]]]
        if g["status"] == "final":
            x += [int(g["away_score"]), int(g["home_score"]), int(g["ending"] != "REG")]
        sch.append(x)

    # ---- the 2027 class
    d27 = json.loads((HERE / "draft_2027.json").read_text(encoding="utf-8"))
    info = {x.split("|")[0]: x.split("|")[1:] for x in d27["info"].split(";")}
    score = collections.defaultdict(list)
    for b in d27["boards"].values():
        l = b.split(",")
        for n in info:
            score[n].append(l.index(n) + 1 if n in l else len(l) + 15)
    order = sorted(info, key=lambda n: sum(score[n]) / 3)
    picks = json.loads((HERE / "picks.json").read_text(encoding="utf-8"))

    data = {"asOf": today.isoformat(), "day0": day0.isoformat(), "teams": teams, "players": out, "dead": dead, "sched": sch,
            "scale": SCALE, "ea": ea, "draft": [[n, info[n][0], info[n][1]] for n in order], "picks": picks}
    js = "window.NHL_DATA=" + json.dumps(data, separators=(",", ":"), ensure_ascii=False) + ";\n"
    (HERE / "data.js").write_text(js, encoding="utf-8")
    print(f"{len(out)} players, {est} contract seasons estimated, {len(hk)} injured, {len(drop)} left out (no position), "
          f"{sum(len(x) > 3 for x in sch)}/{len(sch)} games played, {len(js)//1024} KB")
    return out


if __name__ == "__main__":
    main()
