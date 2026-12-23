"""Build nil.js for the college football front page: every current player with a money figure.

No school publishes what it pays, so each figure is one of three kinds, and the page always says which:
  2  a news outlet reported the deal (nil_public.txt, with the link)
  1  On3's published NIL valuation (nil_public.txt), a projection and not a contract
  0  our estimate, from the College Sports Commission's official pay data

How an estimate is made. The Commission published the middle (median) and high-end (90th percentile) pay of paid players at
each position for calendar 2026, school money and outside NIL together, split into power-conference schools and everyone else.
Players at a position are lined up by their EA rating and each gets the pay that belongs to his place in the line, on a curve
through those two official numbers. At power schools the result then moves toward what the whole roster is thought to cost.
On3 lists every player it values at $1 million or more, so nobody else is put above $950,000.
Cadets and midshipmen at Army, Navy and Air Force can't take NIL money, so they have none.

  python cfb/build_nil.py
"""
import collections
import json
import math
import pathlib
from statistics import NormalDist

from build_data import HERE, SCHOOL, YEAR, key

AS_OF = "2026-12-23"
# position: (power median, power 90th percentile, other median, other 90th percentile), $K. College Sports Commission, October
# 2026, as added up by FootballScoop. Kickers have no published high end; ours is a guess at twice the middle
PAY = {"QB": (296, 2607, 33, 282), "RB": (135, 596, 18, 108), "WR": (141, 702, 17, 105), "TE": (113, 459, 16, 69),
       "OL": (155, 726, 19, 115), "DL": (177, 742, 20, 106), "LB": (135, 654, 19, 104), "DB": (140, 616, 17, 92),
       "K": (57, 114, 12, 24)}
SPOT = {"HB": "RB", "FB": "RB", "LEDG": "EDGE", "REDG": "EDGE", "MIKE": "LB", "WILL": "LB", "SAM": "LB", "FS": "S", "SS": "S", "IDL": "DT"}
GROUP = {**{p: "OL" for p in ("LT", "RT", "LG", "RG", "C", "T", "IOL")}, "EDGE": "DL", "DT": "DL", "CB": "DB", "S": "DB", "P": "K"}
POWER = {"ACC", "Big 12", "Big Ten", "SEC"}
NONE = {"ARMY", "NAVY", "AF"}
TOP = 950


def curve(mid, high, place):
    """Pay at a place in line, 0 to 1, on a log-normal curve through the median and the 90th percentile"""
    return mid * math.exp(NormalDist().inv_cdf(place) * math.log(high / mid) / NormalDist().inv_cdf(.9))


def ease(k):
    """Estimates flatten out as they near the ceiling, so the best players stay in order below it"""
    return k if k <= TOP / 2 else TOP - TOP / 2 * math.exp(1 - 2 * k / TOP)


def tidy(k):
    """Two figures are plenty for an estimate"""
    return int(max(1, round(k, 1 - math.floor(math.log10(k)))) if k >= 1 else 1)


def build():
    teams = [line.split("|") for line in (HERE / "teams.txt").read_text(encoding="utf-8").splitlines()]
    at = {t[1]: t[0] for t in teams}
    power = {t[0]: t[4] in POWER or t[0] == "ND" for t in teams}

    deals, on3, cost, players = {}, {}, {}, []
    lines = [x.split("|") for x in (HERE / "nil_public.txt").read_text(encoding="utf-8").splitlines() if x and x[0] != "#"]
    for kind, name, *r in lines:
        if kind == "deal":
            deals[at[r[0]], key(name)] = [float(r[1]), *r[2:]]
        elif kind == "on3":
            on3[at[r[0]], key(name)] = float(r[1])
        elif kind == "add":
            players.append([at[r[0]], name, r[1], YEAR[r[2]], 0, 0])
        elif kind in ("survey", "model"):
            cost[at[name]] = [kind, *map(float, r)]
    ea = json.loads((HERE / "ea.json").read_text(encoding="utf-8"))
    for label, roster in ea["teams"].items():
        for name, pos, rating, year, shirt, _ in roster:
            players.append([at[SCHOOL.get(label, label)], name, SPOT.get(pos, pos), YEAR[year], int(shirt == "Redshirted"), rating])
    here = {(p[0], key(p[1])) for p in players}
    for line in (HERE / "extra.txt").read_text(encoding="utf-8").splitlines():
        name, pos, school, year, rating = line.split("|")
        if (at[school], key(name)) not in here:
            players.append([at[school], name, SPOT.get(pos, pos), int(year), 0, int(rating)])
    best = {}  # one man listed twice keeps his better rating
    for p in players:
        k = p[0], key(p[1])
        if k not in best or p[5] > best[k][5]:
            best[k] = p
    missing = (set(deals) | set(on3)) - set(best)
    assert not missing, missing

    starter = collections.Counter()
    for p in best.values():
        if p[2] == "QB":
            starter[p[0]] = max(starter[p[0]], p[5])
    lanes = collections.defaultdict(list)
    for k, p in best.items():
        # Teams play one quarterback, so a backup is paid like a much lesser one
        sits = 12 if p[2] == "QB" and p[5] < starter[p[0]] else 0
        lanes[power[p[0]], GROUP.get(p[2], p[2])].append((p[5] - sits, k))
    est = {}
    for (big, group), lane in lanes.items():
        n, below, seen = len(lane), 0, collections.Counter(r for r, _ in lane)
        place = {}
        for rating in sorted(seen):  # equal ratings share a place
            place[rating] = (below + seen[rating] / 2) / n
            below += seen[rating]
        mid, high = PAY[group][:2] if big else PAY[group][2:]
        for rating, k in lane:
            est[k] = curve(mid, high, place[rating])

    out = {}
    for t in teams:
        ab = t[0]
        mine = [k for k in best if k[0] == ab]
        known = {k: (deals[k][0] if k in deals else on3[k]) * 1000 for k in mine if k in deals or k in on3}
        rest = [k for k in mine if k not in known]
        if ab in cost:  # move the estimates toward the roster's published cost, never by more than half or double
            want = sum(cost[ab][1:]) / len(cost[ab][1:]) * 1000 - sum(known.values())
            low, high = .5, 2
            for _ in range(30):
                f = (low + high) / 2
                low, high = (f, high) if sum(ease(est[k] * f) for k in rest) < want else (low, f)
            for k in rest:
                est[k] *= f
        rows = []
        for k in mine:
            _, name, pos, year, shirt, rating = best[k]
            pay = 0 if ab in NONE else round(known[k]) if k in known else tidy(ease(est[k]))
            row = [name, pos, year, shirt, rating, pay, 2 if k in deals else 1 if k in on3 else 0]
            if k in deals:
                row += [round(on3.get(k, 0) * 1000), *deals[k][1:]]
            rows.append(row)
        out[ab] = sorted(rows, key=lambda r: (-r[5], -r[4], r[0]))
    return {"asof": AS_OF, "src": ea["src"], "cost": cost, "none": sorted(NONE), "t": out,
            "teams": [[t[0], t[1], t[2], int(t[3]), t[4], "#" + t[7], "#" + t[8]] for t in teams]}


if __name__ == "__main__":
    data = build()
    (HERE / "nil.js").write_text("/* Built by build_nil.py. Don't edit by hand. */\nvar CFB_NIL=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) +
                                 ";\nif(typeof module!==\"undefined\")module.exports=CFB_NIL;\n", encoding="utf-8")
    kinds = collections.Counter(r[6] for t in data["t"].values() for r in t)
    print(sum(kinds.values()), "players:", kinds[2], "reported deals,", kinds[1], "On3 valuations,", kinds[0], "estimates")
