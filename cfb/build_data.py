"""Build data.js for the college football game.

Teams, records and conferences are kept by hand in teams.txt:
  abbreviation|school|nickname|ESPN logo id|conference|SP+ rating|prestige|color|second color
SP+ is ESPN's, as of December 20, 2026. Prestige (0-100) is our own judgment of money and pull.

Real players come from the NFL game's classes.json, which lists the best prospects of each later
draft: the 2028, 2029 and 2030 drafts are mostly this year's juniors, sophomores and freshmen, and
the classes after that are still in high school. Everyone else in the game is made up.

  python cfb/build_data.py
"""
import collections
import json
import pathlib

HERE = pathlib.Path(__file__).parent
ROOT = HERE.parent


def main():
    teams = []
    for line in (HERE / "teams.txt").read_text(encoding="utf-8").splitlines():
        a, school, nick, espn, conf, sp, prestige, c1, c2 = line.split("|")
        teams.append([a, school, nick, int(espn), conf, float(sp), int(prestige), "#" + c1, "#" + c2])
    assert len(teams) == 138 and len({t[0] for t in teams}) == 138 and len({t[3] for t in teams}) == 138
    at = {t[1]: t[0] for t in teams}

    classes = json.loads((ROOT / "classes.json").read_text(encoding="utf-8"))
    real, recruits, seen, lost = [], collections.defaultdict(list), set(), []
    for draft, players in classes.items():
        for rank, (name, pos, school) in enumerate(players):
            if name in seen:
                continue
            seen.add(name)
            if school.startswith("High school class of "):
                recruits[school[-4:]].append([name, pos])
            elif school in at:
                real.append([name, pos, at[school], 2031 - int(draft), rank])  # last two: year in school, rank in class
            else:
                lost.append(school)
    if lost:
        print("no team found for:", sorted(set(lost)))

    # Names for made-up players: real first and last names, mixed
    first, last = collections.Counter(), collections.Counter()
    for team in json.loads((ROOT / "otc.json").read_text(encoding="utf-8")).values():
        for p in team["pl"]:
            w = p[0].split()
            if len(w) == 2 and w[0].isalpha() and w[1].replace("-", "").isalpha():
                first[w[0]] += 1
                last[w[1]] += 1
    out = {"teams": teams, "real": real, "recruits": recruits, "first": sorted(first), "last": sorted(last)}
    text = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
    (HERE / "data.js").write_text(
        "/* Built by build_data.py. Don't edit by hand. */\nvar CFB_DATA=" + text +
        ";\nif(typeof module!==\"undefined\")module.exports=CFB_DATA;\n", encoding="utf-8")
    print(len(teams), "teams,", len(real), "real players,", {k: len(v) for k, v in recruits.items()},
          "recruits,", len(first), "x", len(last), "names")


if __name__ == "__main__":
    main()
