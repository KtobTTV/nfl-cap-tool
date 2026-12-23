"""Builds data.js for My GM: MLB from the plain tables in data/ (see the README for where they come from).
Run from anywhere: python mlb/build_data.py"""
import json, pathlib, sys

HERE = pathlib.Path(__file__).parent
YEAR = 2027
# How the luxury tax counts deals with deferred money or an average that differs from what is left to pay
TAX_HIT = {"Shohei Ohtani": 46.1, "Kyle Tucker": 57.1, "Blake Snell": 31.7, "Edwin Díaz": 21.1}
# Starters the projections use mostly in relief
FORCE_SP = {"Chad Patrick", "Reese Olson", "JP Sears", "Slade Cecconi", "Logan Allen", "Luis Gil"}
# Ages the contract pages don't give, for players with well under a year of service. Unlisted ones count as 24.
DEFAULT_AGE = 24.5


def table(name):
    team = None
    for line in (HERE / "data" / name).read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("@"):
            team = line[1:]
            continue
        yield team, line.split("|")


def money(text):
    """'25,30P,20C' -> [[25], [30,'P'], [20,'C']]; 'a' marks an arbitration estimate, 'm' the minimum."""
    out = []
    for part in text.split(","):
        if part == "m":
            out.append([0.82, "", "m"])
        elif part.endswith("a"):
            out.append([float(part[:-1]), "", "a"])
        elif part[-1] in "PC":
            out.append([float(part[:-1]), part[-1]])
        else:
            out.append([float(part)])
    return out


def build():
    teams = {}
    record = dict(l.split("|") for l in (HERE / "data" / "records_2026.txt").read_text().splitlines() if l and l[0] != "#")
    for _, (tid, city, name, lg, div, colors, tier, tax) in table("teams.txt"):
        c1, c2 = colors.split(",")
        w, l = map(int, record[tid].split("-"))
        teams[tid] = dict(city=city, name=name, lg=lg, div=div, c1=c1, c2=c2, tier=int(tier), tax=float(tax), last=round(w / (w + l), 4))
    where = {n: p.split(",") for _, (n, p) in table("positions.txt")}
    stats = {}
    for team, (n, pos, b) in table("hitters.txt"):
        stats[team, n] = (pos.split(","), [float(x) for x in b.split(",")])
    for team, (n, b) in table("pitchers.txt"):
        b = [float(x) for x in b.split(",")]
        stats[team, n] = (["SP"] if b[0] >= 5 or n in FORCE_SP else ["RP"], b)
    players, seen = [], set()
    for team, (n, age, svc, pay) in table("contracts.txt"):
        whole, days = svc.split(".")
        pos, b = stats.get((team, n), (where.get(n), None))
        if pos is None:
            pos = ["SP"] if n in SP_NO_STATS else ["RP"]
        o = dict(n=n, t=team, age=float(age), svc=round(int(whole) + int(days) / 172, 2), pos=pos, c=money(pay))
        if b:
            o["b"] = b
        elif n in HURT:
            o["w"] = HURT[n]
        if n in TAX_HIT:
            o["tax"] = TAX_HIT[n]
        players.append(o)
        seen.add((team, n))
    for (team, n), (pos, b) in stats.items():
        if (team, n) not in seen:
            players.append(dict(n=n, t=team, age=AGES.get(n, DEFAULT_AGE), svc=0.2, pos=pos, c=[[0.82, "", "m"]], b=b))
    for _, (n, pos, age, yrs, total, w) in table("free_agents.txt"):
        o = dict(n=n, t=None, age=float(age), svc=7, pos=pos.split(","), c=[], w=float(w))
        if yrs:
            o["ask"] = [int(yrs), float(total)]
        players.append(o)
    top = [dict(n=n, pos=p, t=t) for _, (n, p, t) in table("prospects_top100.txt")]
    draft = [dict(n=n, pos=p, sch=s) for _, (n, p, s) in table("prospects_draft.txt")]
    return dict(year=YEAR, asof="2026-12-22", teams=teams, players=players, top100=top, draft=draft)


# Starters without a 2027 projection, and what established ones who are hurt are worth over a full season (our estimate, in wins)
SP_NO_STATS = {l.split("|")[0] for l in (HERE / "data" / "starters_without_projection.txt").read_text(encoding="utf-8").splitlines() if l and l[0] != "#"}
HURT = {}
for l in (HERE / "data" / "starters_without_projection.txt").read_text(encoding="utf-8").splitlines() + (HERE / "data" / "others_without_projection.txt").read_text(encoding="utf-8").splitlines():
    if l and l[0] != "#":
        n, w = l.split("|")
        HURT[n] = float(w)
AGES = {n: float(a) for _, (n, a) in table("ages.txt")}

if __name__ == "__main__":
    data = build()
    (HERE / "data.js").write_text("/* Built by build_data.py. Don't edit by hand. */\nvar MLB_DATA=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\nif(typeof module!==\"undefined\")module.exports=MLB_DATA;\n", encoding="utf-8")
    print(len(data["players"]), "players,", len(data["teams"]), "teams")
    if "-v" in sys.argv:
        for p in data["players"]:
            if "b" not in p:
                print(p["t"], p["n"], p["pos"], p.get("w"))
