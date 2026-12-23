"""Keep nhl/ea.json on the ratings EA publishes for its NHL game.

    python nhl/ea_ratings.py            # then run nhl/build_data.py

EA's ratings page lists the best 300 men in the NHL, 84 and up. Anything unexpected stops the script and leaves
ea.json as it was.
ea.json: {"src", "read": the day it was read, "r": [[name, team, position, overall]]}
"""
import datetime, json, math, pathlib, re, time, urllib.request

HERE = pathlib.Path(__file__).parent
URL = "https://www.ea.com/games/nhl/ratings?gender=0"
POS = {"Center": "C", "Left Wing": "L", "Right Wing": "R", "Left Defense": "D", "Right Defense": "D", "Goalie": "G"}


def page(n):
    q = urllib.request.Request(f"{URL}&page={n}", headers={"User-Agent": "Mozilla/5.0"})
    s = urllib.request.urlopen(q, timeout=40).read().decode("utf-8")
    p = json.loads(re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', s, re.S)[1])["props"]["pageProps"]
    return p["gameDetails"]["slug"], p["ratingDetails"]["totalItems"], p["ratingDetails"]["items"]


def main():
    game, total, l = page(1)
    for n in range(2, math.ceil(total / len(l)) + 1):
        time.sleep(1.5)
        l += page(n)[2]
    if len({x["id"] for x in l}) != total or total < 200:
        raise SystemExit(f"got {len(l)} of {total} players; keeping the old file")
    teams = {f"{v[0]} {v[1]}": k for k, v in json.loads((HERE / "teams.json").read_text(encoding="utf-8")).items()}
    r = [[f'{x["firstName"]} {x["lastName"]}', teams.get(x["team"]["label"], ""), POS[x["position"]["id"]], x["overallRating"]] for x in l]
    r.sort(key=lambda x: (-x[3], x[0]))
    d = {"src": "NHL " + re.search(r"(\d+)$", game)[1], "read": datetime.date.today().isoformat(), "r": r}
    (HERE / "ea.json").write_text(json.dumps(d, ensure_ascii=False).replace("], [", "],\n["), encoding="utf-8")
    print(d["src"], len(r), "players,", r[-1][3], "to", r[0][3], "|", sum(not x[1] for x in r), "without a team here")


if __name__ == "__main__":
    main()
