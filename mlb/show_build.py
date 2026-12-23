"""Keep data/the_show.json on MLB The Show's latest roster update: every "Live" card, which is a real player at his
current rating. The numbers come from the game's own public data (https://mlb26.theshow.com/apis/docs) and belong to
Sony Interactive Entertainment and MLB. Anything unexpected stops the script and leaves the file as it was.

Usage: python mlb/show_build.py && python mlb/build_data.py
the_show.json: {"src", "skills": {"H": [names], "P": [names]}, "r": [[name, team, [positions], overall, age, [skills], "bats throws"]]}
"""
import json, pathlib, sys, time, urllib.request

HERE = pathlib.Path(__file__).parent
BASE = "https://mlb26.theshow.com/apis/"
SRC = "MLB The Show 26, final roster update (November 6, 2026)"


def mean(*k):
    return lambda c: round(sum(int(c[x]) for x in k) / len(k))


SKILLS = {
    "H": [("Contact", mean("contact_left", "contact_right")), ("Power", mean("power_left", "power_right")), ("Plate vision", mean("plate_vision")), ("Fielding", mean("fielding_ability")), ("Arm", mean("arm_strength")), ("Speed", mean("speed"))],
    "P": [("Strikeouts", mean("k_per_bf_left", "k_per_bf_right")), ("Control", mean("bb_per_bf")), ("Hits allowed", mean("hits_per_bf_left", "hits_per_bf_right")), ("Home runs allowed", mean("hr_per_bf")), ("Velocity", mean("pitch_velocity")), ("Stamina", mean("stamina"))],
}


def get(path):
    for k in range(4):
        try:
            q = urllib.request.Request(BASE + path, headers={"User-Agent": "roster-build/1.0"})
            return json.load(urllib.request.urlopen(q, timeout=40))
        except OSError:
            if k == 3:
                raise
            time.sleep(3 * (k + 1))


def main():
    out, seen, page, pages = [], set(), 1, 1
    while page <= pages:
        d = get("items.json?type=mlb_card&page=%d" % page)
        pages = d["total_pages"]
        for c in d["items"]:
            if c["series"] != "Live" or c["uuid"] in seen:
                continue
            seen.add(c["uuid"])
            pos = [c["display_position"]] + [x.strip() for x in (c.get("display_secondary_positions") or "").split(",") if x.strip()]
            pos = ["RP" if x == "CP" else x for x in pos]
            k = "P" if pos[0] in ("SP", "RP") else "H"
            out.append([c["name"], c["team_short_name"], pos, int(c["ovr"]), int(c["age"]), [f(c) for _, f in SKILLS[k]], c["bat_hand"] + c["throw_hand"]])
        page += 1
        time.sleep(0.15)
    if len(out) < 1000 or not any(r[0] == "Aaron Judge" for r in out):
        sys.exit("Only %d live cards: something changed, so the file stays as it was." % len(out))
    text = json.dumps({"src": SRC, "skills": {k: [n for n, _ in v] for k, v in SKILLS.items()}, "r": sorted(out)}, ensure_ascii=False, separators=(",", ":"))
    (HERE / "data" / "the_show.json").write_text(text.replace("],[\"", "],\n[\""), encoding="utf-8")
    print(len(out), "live cards from", pages, "pages")


if __name__ == "__main__":
    main()
