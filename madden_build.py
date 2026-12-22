"""Turn a Madden NFL ratings export into madden.json: one line per player on an NFL roster, keyed by Over The Cap id.

The ratings belong to Electronic Arts and are used here with its permission. This script doesn't download anything:
give it a file holding the list of players from an EA ratings update.

Usage: python madden_build.py players.json players.csv      (players.csv: nflverse player list, for birthdays)
madden.json: {"src", "skills": {position: [names]}, "r": {otc id: [overall, [skills]]}}
"""
import collections, json, pathlib, re, sys, unicodedata
import pandas as pd
here = pathlib.Path(__file__).parent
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


def main(src, players):
    M = json.loads(pathlib.Path(src).read_text(encoding="utf-8")); O = json.loads((here / "otc.json").read_text(encoding="utf-8"))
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
    label = "Madden NFL 27, " + M[0]["iteration"]["label"].replace(" Ratings", " update")
    (here / "madden.json").write_text(json.dumps({"src": label, "skills": {g: [n for n, _ in s] for g, s in SKILLS.items()}, "r": out}, separators=(",", ":")), encoding="utf-8")
    print(label, "| matched", len(out), "of", len(M), "| not matched:", miss)


if __name__ == "__main__":
    main(*sys.argv[1:])
