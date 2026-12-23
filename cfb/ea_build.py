"""Keep ea.json on EA Sports College Football's latest ratings update.

The ratings belong to Electronic Arts. Its ratings page is read one page at a time, the same way madden_build.py reads
Madden's. The first page says which update is out; the rest are only read when that update is new. Anything
unexpected stops the script and leaves ea.json as it was.

  python cfb/ea_build.py      (then python cfb/build_data.py)
ea.json: {"src", "teams": {EA team: [[name, position, overall, year in school, redshirt status, EA id], ...]}}
"""
import collections
import json
import math
import pathlib
import re
import time
import urllib.request

HERE = pathlib.Path(__file__).parent
URL = "https://www.ea.com/games/ea-sports-college-football/ratings"


def page(n):
    """One page of the ratings: (game, update, how many players in all, players)"""
    for k in range(3):
        try:
            q = urllib.request.Request(URL + ("?page=%d" % n if n > 1 else ""), headers={"User-Agent": "Mozilla/5.0"})
            s = urllib.request.urlopen(q, timeout=40).read().decode("utf-8")
            break
        except OSError:
            if k == 2:
                raise
            time.sleep(5 * (k + 1))
    p = json.loads(re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', s, re.S)[1])["props"]["pageProps"]
    d = p["ratingDetails"]
    return p["gameDetails"]["slug"], d["items"][0]["iteration"]["label"], d["totalItems"], [
        {k: x.get(k) for k in ("id", "firstName", "lastName", "overallRating", "schoolYear", "redShirtStatus")}
        | {"team": x["team"]["label"], "pos": x["position"]["shortLabel"]} for x in d["items"]]


def main():
    game, update, total, players = page(1)
    label = "EA Sports College Football %s, %s" % (re.search(r"(\d+)$", game)[1], update.replace("Launch Ratings", "launch ratings").replace(" Ratings", " update"))
    out = HERE / "ea.json"
    if out.exists() and json.loads(out.read_text(encoding="utf-8"))["src"] == label:
        print(label, "is still the latest")
        return
    for n in range(2, math.ceil(total / len(players)) + 1):
        time.sleep(1.5)
        g, u, _, more = page(n)
        if (g, u) != (game, update):
            raise SystemExit("the update changed while it was being read; keeping the old file")
        players += more
    if len({x["id"] for x in players}) != total:
        raise SystemExit("got %d of %d players; keeping the old file" % (len({x["id"] for x in players}), total))
    teams = collections.defaultdict(list)
    for x in players:
        teams[x["team"]].append([(x["firstName"] + " " + x["lastName"]).strip(), x["pos"], x["overallRating"], x["schoolYear"], x["redShirtStatus"], x["id"]])
    text = ",\n".join(json.dumps(t, ensure_ascii=False) + ":" + json.dumps(teams[t], ensure_ascii=False, separators=(",", ":")) for t in sorted(teams))
    out.write_text('{"src":' + json.dumps(label) + ',"teams":{\n' + text + "}}\n", encoding="utf-8")
    print(label, "-", total, "players on", len(teams), "teams")


if __name__ == "__main__":
    main()
