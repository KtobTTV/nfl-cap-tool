"""Keep madden.json on Madden NFL's latest ratings update: one line per player on an NFL roster, keyed by Over The Cap id.

The ratings belong to Electronic Arts and are used here with its permission. The first page of EA's ratings says which
update is out; the other pages are only read when that update is new, one at a time. Anything unexpected stops the
script and leaves madden.json as it was.

Usage: python madden_build.py       (run by the weekly refresh, before ratings_build.py)
madden.json: {"src", "skills": {position: [names]}, "r": {otc id: [overall, [skills]]}}
"""
import collections, io, json, math, pathlib, re, time, unicodedata, urllib.request
import pandas as pd
import contract_model as cm
here = pathlib.Path(__file__).parent
URL = "https://www.ea.com/games/madden-nfl/ratings"
ROUTE = ("shortRouteRunning", "mediumRouteRunning", "deepRouteRunning")
# The skills shown for each position: name on the page, Madden attribute (or the average of several)
SKILLS = {
    "QB": [("Short accuracy", "throwAccuracyShort"), ("Deep accuracy", "throwAccuracyDeep"), ("Arm strength", "throwPower"), ("Under pressure", "throwUnderPressure"), ("Awareness", "awareness")],
    "RB": [("Vision", "bCVision"), ("Power", "trucking"), ("Elusiveness", "jukeMove"), ("Speed", "speed"), ("Ball security", "carrying")],
    "WR": [("Route running", ROUTE), ("Release", "release"), ("Hands", "catching"), ("Contested catch", "catchInTraffic"), ("Speed", "speed")],
    "TE": [("Route running", ROUTE), ("Hands", "catching"), ("Contested catch", "catchInTraffic"), ("Run blocking", "runBlock"), ("Speed", "speed")],
    "OT": [("Pass blocking", "passBlock"), ("Run blocking", "runBlock"), ("Impact blocking", "impactBlocking"), ("Strength", "strength"), ("Awareness", "awareness")],
    "EDGE": [("Finesse moves", "finesseMoves"), ("Power moves", "powerMoves"), ("Block shedding", "blockShedding"), ("Speed", "speed"), ("Tackling", "tackle")],
    "IDL": [("Power moves", "powerMoves"), ("Finesse moves", "finesseMoves"), ("Block shedding", "blockShedding"), ("Strength", "strength"), ("Tackling", "tackle")],
    "LB": [("Tackling", "tackle"), ("Pursuit", "pursuit"), ("Play recognition", "playRecognition"), ("Zone coverage", "zoneCoverage"), ("Block shedding", "blockShedding")],
    "CB": [("Man coverage", "manCoverage"), ("Zone coverage", "zoneCoverage"), ("Press", "press"), ("Speed", "speed"), ("Tackling", "tackle")],
    "S": [("Zone coverage", "zoneCoverage"), ("Man coverage", "manCoverage"), ("Play recognition", "playRecognition"), ("Speed", "speed"), ("Tackling", "tackle")],
}
SKILLS["IOL"] = SKILLS["OT"]; SKILLS["FB"] = SKILLS["RB"]
G = {"LT": "OT", "RT": "OT", "T": "OT", "LG": "IOL", "RG": "IOL", "C": "IOL"}
ALIAS = {"kamcurl": "kamrencurl"}
# Madden position groups, to tell two players with one name apart
SIDE = {"HB": "RB", "LEDG": "EDGE", "REDG": "EDGE", "DT": "IDL", "MIKE": "LB", "WILL": "LB", "SAM": "LB", "FS": "S", "SS": "S"}


def key(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    s = re.sub(r"[^a-z]", "", re.sub(r"\b(jr|sr|ii|iii|iv|v)\b\.?", "", s)); return ALIAS.get(s, s)


def page(n):
    """One page of the ratings: (game, update, how many players in all, players)"""
    for k in range(3):
        try:
            q = urllib.request.Request(URL + ("?page=%d" % n if n > 1 else ""), headers={"User-Agent": "Mozilla/5.0"})
            s = urllib.request.urlopen(q, timeout=40).read().decode("utf-8"); break
        except OSError:
            if k == 2:
                raise
            time.sleep(5 * (k + 1))
    p = json.loads(re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', s, re.S)[1])["props"]["pageProps"]
    d = p["ratingDetails"]; return p["gameDetails"]["slug"], d["items"][0]["iteration"]["label"], d["totalItems"], d["items"]


def name_of(game, update):
    """madden-nfl-27, Week 14 Ratings -> Madden NFL 27, Week 14 update"""
    return "Madden NFL %s, %s" % (re.search(r"(\d+)$", game)[1], update.replace("Launch Ratings", "launch ratings").replace(" Ratings", " update"))


def main():
    game, update, total, M = page(1); label = name_of(game, update); f = here / "madden.json"
    if f.exists() and json.loads(f.read_text(encoding="utf-8"))["src"] == label:
        print(label, "is still the latest"); return
    for n in range(2, math.ceil(total / len(M)) + 1):
        time.sleep(1.5); g, u, _, l = page(n)
        if (g, u) != (game, update):
            raise SystemExit("the update changed while it was being read; keeping the old file")
        M += l
    if len({x["id"] for x in M}) != total:
        raise SystemExit("got %d of %d players; keeping the old file" % (len({x["id"] for x in M}), total))
    save(M, label, io.BytesIO(cm.fetch("players/players.csv")))


def save(M, label, players):
    O = json.loads((here / "otc.json").read_text(encoding="utf-8"))
    P = pd.read_csv(players, low_memory=False).dropna(subset=["otc_id"]); born = dict(zip(P.otc_id.astype(int).astype(str), P.birth_date))
    row = {str(r[4]): r for t in O.values() for r in t["pl"]}; day, name = collections.defaultdict(list), collections.defaultdict(list)
    for i, r in row.items():
        day[born.get(i)].append(i); name[key(r[0])].append(i)
    out, miss = {}, []
    for x in M:
        n, last = key(x["firstName"] + x["lastName"]), key(x["lastName"]); g = SIDE.get(x["position"]["id"], x["position"]["id"])
        c = [i for i in day.get(x["birthdate"][:10], []) if key(row[i][0]) == n or key(row[i][0]).endswith(last)]
        c = c if len(c) == 1 else [i for i in name[n] if len(name[n]) == 1 or G.get(row[i][1], row[i][1]) == G.get(g, g)]
        if len(c) != 1 or c[0] in out:
            miss.append("%s %s %s %d" % (x["firstName"], x["lastName"], g, x["overallRating"])); continue
        p = G.get(row[c[0]][1], row[c[0]][1]); v = lambda a: x["stats"][a]["value"]
        out[c[0]] = [x["overallRating"], [round(sum(map(v, a)) / len(a)) if isinstance(a, tuple) else v(a) for _, a in SKILLS.get(p, [])]]
    if len(out) < 1700:
        raise SystemExit("only %d players matched; keeping the old file" % len(out))
    (here / "madden.json").write_text(json.dumps({"src": label, "skills": {g: [n for n, _ in s] for g, s in SKILLS.items()}, "r": out}, separators=(",", ":")), encoding="utf-8")
    print(label, "| matched", len(out), "of", len(M), "| not matched:", miss)


if __name__ == "__main__":
    main()
