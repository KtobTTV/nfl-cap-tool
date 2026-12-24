"""Writes coach_names.js: the head coach of every NBA, NHL, MLB, FBS and Division I basketball team.

    python3 build_coaches.py

Reads each team's coach from ESPN's public roster pages. The NFL's coaches live in index.html (HCR) with their schemes.
FIX holds what ESPN gets wrong or leaves out. Check it against the news before each run, and drop a line once ESPN has caught up.
"""
import concurrent.futures as cf, datetime, json, re, subprocess, urllib.request

API = "https://site.api.espn.com/apis/site/v2/sports/%s/teams/%s/roster"
ALIAS = {
    "nba": {"GSW": "gs", "NOP": "no", "NYK": "ny", "SAS": "sa", "UTA": "utah", "WAS": "wsh"},
    "nhl": {"LAK": "la", "NJD": "nj", "SJS": "sj", "TBL": "tb", "UTA": "utah"},
    "mlb": {"CWS": "chw"},
}
FIX = {
    "cfb": {"CSU": "Brent Vigen"},      # hired December 2026
    "cbb": {"LSU": "Will Wade", "NICH": "Darion Brown"},
}
SPORT = {"nba": "basketball/nba", "nhl": "hockey/nhl", "mlb": "baseball/mlb",
         "cfb": "football/college-football", "cbb": "basketball/mens-college-basketball"}


def teams():
    """{sport: [(abbreviation in the game, ESPN id)]}"""
    js = r"""
global.window=global;const N=require('./nba/data.js'),F=require('./cfb/league.js');
for(const f of ['cbb/data.js','nhl/data.js','mlb/data.js'])(0,eval)(require('fs').readFileSync(f,'utf8'));
console.log(JSON.stringify({nba:N.teams.map(t=>t[0]),nhl:Object.keys(NHL_DATA.teams),mlb:Object.keys(MLB_DATA.teams),cfb:F.T,cbb:CBB.teams}))"""
    d = json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout)
    out = {}
    for s in ("nba", "nhl", "mlb"):
        out[s] = [(ab, ALIAS[s].get(ab, ab.lower())) for ab in d[s]]
    out["cfb"] = [(t["ab"], t["espn"]) for t in d["cfb"]]
    out["cbb"] = [(t["ab"], t["id"]) for t in d["cbb"]]
    return out


def coach(job):
    sport, ab, i = job
    if ab in FIX.get(sport, {}):
        return FIX[sport][ab]
    for _ in range(3):
        try:
            with urllib.request.urlopen(API % (SPORT[sport], i), timeout=30) as r:
                c = json.load(r).get("coach") or []
            c = c[0] if isinstance(c, list) and c else c or {}
            return re.sub(r"\s+", " ", "%s %s" % (c.get("firstName", ""), c.get("lastName", ""))).strip()
        except OSError:
            pass
    return ""


def main():
    out, today = {}, datetime.date.today().isoformat()
    for sport, l in teams().items():
        with cf.ThreadPoolExecutor(12) as ex:
            names = list(ex.map(coach, [(sport, ab, i) for ab, i in l]))
        print(sport, len(l), "teams, no coach found:", [ab for (ab, _), n in zip(l, names) if not n])
        out[sport] = [[ab, n] for (ab, _), n in zip(l, names)]
    with open("coach_names.js", "w", encoding="utf-8") as f:
        f.write("/* Head coaches as of %s, from ESPN's roster pages. Written by build_coaches.py, so don't edit it by hand.\n"
                "   Each list is in the order the game keeps its teams. An empty name gets a made-up one. */\n"
                '(function(root){var C={asOf:"%s"' % (today, today))
        for s, l in out.items():
            f.write(",\n%s:%s" % (s, json.dumps("|".join(ab + ":" + n for ab, n in l), ensure_ascii=False)))
        f.write('};\nroot.COACH_NAMES=C;if(typeof module!=="undefined"&&module.exports)module.exports=C;\n})(typeof window!=="undefined"?window:globalThis);\n')


if __name__ == "__main__":
    main()
