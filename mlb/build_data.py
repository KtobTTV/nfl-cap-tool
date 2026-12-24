"""Builds data.js for My GM: MLB from the plain tables in data/ (see the README for where they come from).
Run from anywhere: python mlb/build_data.py"""
import collections, json, pathlib, re, sys, unicodedata

HERE = pathlib.Path(__file__).parent
YEAR = 2027
# How the luxury tax counts deals with deferred money or an average that differs from what is left to pay
TAX_HIT = {"Shohei Ohtani": 46.1, "Kyle Tucker": 57.1, "Blake Snell": 31.7, "Edwin Díaz": 21.1}
# Cut short in The Show
SHOW_NAME = {"Christian Encarnacion": "Christian Encarnacion-Strand"}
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


def plain(name):
    name = "".join(c for c in unicodedata.normalize("NFD", name) if not unicodedata.combining(c)).lower()
    return re.sub(r"[^a-z]", "", re.sub(r"\b(jr|sr|ii|iii|iv)\b\.?", "", name))


def add_the_show(players, teams):
    """Overall ratings and skills from data/the_show.json (see show_build.py). Teams and contracts stay ours, which are newer.
    Its players we have no contract for go to their club's farm if they're young, or else to the open market."""
    show = json.loads((HERE / "data" / "the_show.json").read_text(encoding="utf-8"))
    code = {"WAS": "WSH", "OAK": "ATH"}
    arm = lambda pos: pos[0] in ("SP", "RP")
    cards, used = collections.defaultdict(list), set()
    for i, r in enumerate(show["r"]):
        r[1] = code.get(r[1], r[1])
        cards[plain(SHOW_NAME.get(r[0], r[0]))].append((i, r))
    for p in players:
        found = [x for x in cards[plain(p["n"])] if x[0] not in used and (arm(x[1][2]) == arm(p["pos"]) or p["n"] == "Shohei Ohtani")]
        if not found:
            continue
        # two players with one name: the one on the same team, then the closest age (theirs are from the season, ours for next year)
        i, r = min(found, key=lambda x: (x[1][1] != p["t"], abs(x[1][4] + 1 - p["age"])))
        used.add(i)
        p["ov"] = r[3]
        p["bt"] = r[6]
        if arm(r[2]) == arm(p["pos"]):
            p["sk"] = r[5]
            if not arm(p["pos"]):
                p["pos"] = p["pos"] + [x for x in r[2] if x not in p["pos"] and x != "DH"]
    names = {plain(p["n"]) for p in players}
    for i, (n, t, pos, ovr, age, skills, hands) in enumerate(show["r"]):
        if i in used or plain(n) in names or age > 43:
            continue
        o = dict(n=n, t=None, age=age + 0.6, svc=7, pos=[x for x in pos if x != "DH"] or ["DH"], c=[], ov=ovr, sk=skills, bt=hands)
        if t in teams and age <= 28:
            o.update(t=t, svc=0.4, c=[[0.82, "", "m"]], farm=1)
        elif ovr < (69 if t == "FA" else 66):
            continue
        names.add(plain(n))
        players.append(o)
    return dict(src=show["src"], skills=show["skills"])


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
    show = add_the_show(players, teams)
    top = [dict(n=n, pos=p, t=t) for _, (n, p, t) in table("prospects_top100.txt")]
    draft = [dict(n=n, pos=p, sch=s) for _, (n, p, s) in table("prospects_draft.txt")]
    return dict(year=YEAR, asof="2026-12-22", teams=teams, players=players, show=show, top100=top, draft=draft)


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
            if "b" not in p and "ov" not in p:
                print(p["t"], p["n"], p["pos"], p.get("w"))
