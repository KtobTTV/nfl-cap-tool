"""Build draft.json for the My GM mock draft.

    python build_draft.py <boards_dir>   # combine public big boards into our own average ranking
    python build_draft.py                # keep the prospects already in draft.json, refresh order and pay

Prospects: our own average of several public big boards. Only names, positions, schools and the
average rank are kept; no source's ranking is stored. Each boards_dir/*.txt file is one board,
"name|position|school" per line in rank order. The boards are not committed: their sites do not
allow republishing, and they are read by hand, never scraped.

Draft order: the current regular-season standings from nflverse, worst record first
(ties by point differential). Seven rounds; compensatory picks are not included. Picks that have
been traded in real life go to the team that owns them (pick_trades.json, kept by hand).

Rookie pay: the cap hits for the first four seasons of last year's draftees by overall pick,
smoothed, then grown by the change in the salary cap.
"""
import csv, io, json, re, sys, urllib.request
from pathlib import Path

HERE = Path(__file__).parent
GAMES = "https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv"
NFLV = {"LA": "LAR", "LV": "LV", "OAK": "LV", "SD": "LAC", "STL": "LAR", "WSH": "WAS"}
POS = {"WR": "WR", "CB": "CB", "EDGE": "EDGE", "ED": "EDGE", "QB": "QB", "RB": "RB", "TE": "TE",
       "S": "S", "LB": "LB", "DT": "IDL", "DL": "IDL", "OT": "T", "OL": "OL", "IOL": "IOL",
       "OG": "IOL", "OC": "IOL", "C": "IOL"}
ALIAS = {"william echoles": "will echoles", "anthony knapp": "anthonie knapp"}
MISS = 175  # rank given to a prospect a board leaves out of its list


def key(name):
    n = re.sub(r"[.'’]", "", name.lower())
    n = re.sub(r"\b(jr|sr|ii|iii|iv)\b", "", n)
    n = re.sub(r"[^a-z ]+", " ", n)
    n = " ".join(n.split())
    return ALIAS.get(n, n)


def clean_name(name):
    return re.sub(r"\s+", " ", name).strip()


def board(dir_):
    boards = [[l.split("|") for l in f.read_text(encoding="utf-8").splitlines() if l.count("|") == 2]
              for f in sorted(Path(dir_).glob("*.txt"))]
    info, ranks = {}, {}
    for b in boards:
        for r, (name, pos, school) in enumerate(b, 1):
            k = key(name)
            ranks.setdefault(k, [MISS] * len(boards))
            ranks[k][boards.index(b)] = r
            i = info.setdefault(k, {"n": clean_name(name), "s": school.strip(), "ps": []})
            i["ps"].append(POS.get(pos.strip().upper(), pos.strip().upper()))
            if len(name) > len(i["n"]) and "'" in name: i["n"] = clean_name(name)
    out = []
    for k, rs in ranks.items():
        on = sum(1 for r in rs if r < MISS)
        if on < 2 and min(rs) > 60:  # a fringe name on one board only
            continue
        ps = info[k]["ps"]
        # Most specific position wins: T or IOL over OL; otherwise the most common
        spec = [p for p in ps if p != "OL"]
        pos = max(set(spec or ps), key=(spec or ps).count)
        if pos == "OL": pos = "IOL"
        out.append({"n": info[k]["n"], "p": pos, "s": info[k]["s"], "avg": sum(rs) / len(rs), "on": on})
    out.sort(key=lambda x: (x["avg"], -x["on"]))
    return [[o["n"], o["p"], o["s"]] for o in out], len(boards)


def standings():
    rows = list(csv.DictReader(io.StringIO(urllib.request.urlopen(GAMES, timeout=60).read().decode())))
    season = max(int(r["season"]) for r in rows if r["home_score"])
    rec = {}
    for r in rows:
        if int(r["season"]) != season or r["game_type"] != "REG" or not r["home_score"]:
            continue
        h, a, hs, as_ = NFLV.get(r["home_team"], r["home_team"]), NFLV.get(r["away_team"], r["away_team"]), int(r["home_score"]), int(r["away_score"])
        for t, f, g in ((h, hs, as_), (a, as_, hs)):
            w, l, tie, pd = rec.get(t, (0, 0, 0, 0))
            rec[t] = (w + (f > g), l + (f < g), tie + (f == g), pd + f - g)
    order = sorted(rec, key=lambda t: ((rec[t][0] + rec[t][2] / 2) / max(1, sum(rec[t][:3])), rec[t][3]))
    return season, order, {t: list(rec[t]) for t in rec}


def traded(year, order):
    """own: {overall pick: owner} for this draft; fut: {"2028-1-NE": owner} for the two after it"""
    path = HERE / "pick_trades.json"
    if not path.exists(): return {}, {}
    t = json.loads(path.read_text(encoding="utf-8"))
    now = {r: dict(v) for r, v in t.get(str(year), {}).items()}
    for b in t.get("better_of", []):  # "the earlier of two picks" depends on the standings
        if b["year"] == year:
            a, z = sorted(b["of"], key=order.index)
            now.setdefault(str(b["round"]), {}).update({a: b["first"], z: b["second"]})
    own = {(int(r) - 1) * 32 + order.index(frm) + 1: to for r, v in now.items() for frm, to in v.items() if to != frm}
    fut = {f"{y}-{r}-{frm}": to for y in (year + 1, year + 2) for r, v in t.get(str(y), {}).items() for frm, to in v.items()}
    return own, fut


def rookie_pay(otc):
    pts = {}
    for team in otc:
        prof = json.loads((HERE / "profiles" / f"{team}.json").read_text(encoding="utf-8"))
        for row in otc[team]["pl"]:
            p = prof.get(str(row[4]))
            if not p or not p.get("b") or not p["b"][3] or not p.get("k"): continue
            dy, rd, ov = p["b"][3][:3]
            if p["k"][5] != "Drafted" or not ov: continue
            pts.setdefault(dy, {})[ov] = row[2][:4]
    dy = max(pts)
    got = pts[dy]
    # Fill every slot 1..224 from the nearest real slots, then smooth each year with a moving median
    scale = []
    known = sorted(got)
    for s in range(1, 225):
        lo = max([k for k in known if k <= s], default=known[0])
        hi = min([k for k in known if k >= s], default=known[-1])
        a, b = got[lo], got[hi]
        t = 0 if hi == lo else (s - lo) / (hi - lo)
        scale.append([a[i] + (b[i] - a[i]) * t for i in range(4)])
    sm = []
    for s in range(224):
        win = scale[max(0, s - 3): s + 4]
        sm.append([round(sorted(w[i] for w in win)[len(win) // 2], 2) for i in range(4)])
    # Keep it non-increasing by pick
    for s in range(1, 224):
        sm[s] = [min(sm[s][i], sm[s - 1][i]) for i in range(4)]
    return dy, len(got), sm


def main():
    otc = json.loads((HERE / "otc.json").read_text(encoding="utf-8"))
    path = HERE / "draft.json"
    old = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    if len(sys.argv) > 1:
        prospects, nb = board(sys.argv[1])
    else:
        prospects, nb = old["pr"], old.get("nb", 0)
    season, order, rec = standings()
    dy, n, pay = rookie_pay(otc)
    cap = [otc[t]["cap"] for t in otc][0] if isinstance(otc[next(iter(otc))].get("cap"), list) else None
    grow = round(cap[1] / cap[0], 4) if cap and cap[0] else 1.0
    own, fut = traded(season + 1, order)
    out = {"year": season + 1, "season": season, "nb": nb, "order": order, "rec": rec, "own": own, "fut": fut,
           "payFrom": dy, "paySlots": n, "grow": grow,
           "pay": [[round(v * grow, 2) for v in p] for p in pay], "pr": prospects}
    path.write_text(json.dumps(out, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    print(f"prospects {len(prospects)} from {nb} boards; order from {season} standings: {order[:5]}...; "
          f"pay from {dy} draftees ({n} slots), x{grow}; pick 1 {out['pay'][0]}, pick 32 {out['pay'][31]}, pick 224 {out['pay'][223]}")


if __name__ == "__main__":
    main()
