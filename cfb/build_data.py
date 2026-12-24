"""Build data.js for the college football game.

Teams, records and conferences are kept by hand in teams.txt:
  abbreviation|school|nickname|ESPN logo id|conference|SP+ rating|prestige|color|second color
SP+ is ESPN's, as of December 20, 2026. Prestige (0-100) is our own judgment of money and pull.

Players and ratings come from ea.json (EA Sports College Football, built by ea_build.py). The game opens in January
2027, so everyone moves up a year. Seniors who have used five years are gone, and so are the players the NFL game
expects in the 2027 draft (draft.json). A senior who hasn't redshirted gets the fifth year the new rule gives him.

extra.txt lists players EA leaves out who are on a real roster and played a lot or are on the NFL draft lists:
  name|position|school|year in school in 2026|our own estimate of a rating
The NFL game's classes.json says who has pro talent, and names the incoming freshmen and the recruits after them.

  python cfb/build_data.py
"""
import collections
import json
import pathlib
import re
import unicodedata

HERE = pathlib.Path(__file__).parent
ROOT = HERE.parent


# EA's names for schools and positions, and ours
SCHOOL = {"Appalachian State": "App State", "Cal": "California", "Connecticut": "UConn", "FAU": "Florida Atlantic",
          "Miami (Ohio)": "Miami (OH)", "Middle Tennessee State": "Middle Tennessee"}
POS = {"HB": "RB", "FB": "RB", "LEDG": "EDGE", "REDG": "EDGE", "DT": "IDL", "MIKE": "LB", "WILL": "LB", "SAM": "LB",
       "FS": "S", "SS": "S", "LT": "T", "RT": "T", "LG": "IOL", "RG": "IOL", "C": "IOL",
       **{p: p for p in ("QB", "WR", "TE", "CB", "K", "P")}}
YEAR = {"Freshman": 1, "Sophomore": 2, "Junior": 3, "Senior": 4}


def key(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z]", "", re.sub(r"\b(jr|sr|ii|iii|iv|v)\b\.?", "", s))


def side(pos):
    """Part of the field, to tell two players with one name apart while letting a safety match a corner"""
    return {"T": "line", "IOL": "line", "EDGE": "front", "IDL": "front", "LB": "front", "CB": "back", "S": "back"}.get(pos, "skill" if pos in ("RB", "WR", "TE") else pos)


def ceiling(t):
    """What a player on the draft lists could become. 0 leaves it to chance"""
    return round(99 - t[1] * .035) if t else 0


def leaving():
    """The portal lines of now_public.txt: (school, [names])"""
    for line in (HERE / "now_public.txt").read_text(encoding="utf-8").splitlines():
        if line.startswith("out|"):
            _, school, names = line.split("|")
            yield school, re.split(r";\s*", names)


def main():
    teams = []
    for line in (HERE / "teams.txt").read_text(encoding="utf-8").splitlines():
        a, school, nick, espn, conf, sp, prestige, c1, c2 = line.split("|")
        teams.append([a, school, nick, int(espn), conf, float(sp), int(prestige), "#" + c1, "#" + c2])
    assert len(teams) == 138 and len({t[0] for t in teams}) == 138 and len({t[3] for t in teams}) == 138
    at = {t[1]: t[0] for t in teams}

    ea = json.loads((HERE / "ea.json").read_text(encoding="utf-8"))
    draft = json.loads((ROOT / "draft.json").read_text(encoding="utf-8"))
    classes = json.loads((ROOT / "classes.json").read_text(encoding="utf-8"))
    pros = {(key(n), side(p)): k + 1 for k, (n, p, _) in enumerate(draft["pr"])}
    talent = {}  # how far off the draft is, and the rank in it
    for year in ("2028", "2029"):
        for rank, (name, pos, school) in enumerate(classes[year]):
            talent.setdefault((key(name), side(pos)), (year, rank, name, pos, school))

    # Whoever has said he's transferring is staying in college, whatever the draft lists or his class say
    stays = {(key(n), school) for school, names in leaving() for n in names}

    real, gone, here = [], [], set()
    for label, players in ea["teams"].items():
        t = at[SCHOOL.get(label, label)]
        for name, pos, o, year, shirt, _ in players:
            pos = POS[pos]
            k = (key(name), side(pos))
            here.add(k)
            y = YEAR[year] + (2 if shirt == "Redshirted" else 1)
            if (key(name), t) in stays:
                y = min(y, 5)
            elif y > 5 or k in pros:
                gone.append([name, pos, t, o, pros.get(k, 0)])
                continue
            real.append([name, pos, t, y, o, ceiling(talent.get(k))])
    for line in (HERE / "extra.txt").read_text(encoding="utf-8").splitlines():
        name, pos, school, year, o = line.split("|")
        k = (key(name), side(pos))
        if k in here:
            continue
        here.add(k)
        if k not in pros:
            real.append([name, pos, at[school], int(year) + 1, int(o), ceiling(talent.get(k))])
    # On the draft lists but in neither place: his listed school, rated by his rank
    for k, (year, rank, name, pos, school) in talent.items():
        if k not in here and k not in pros and school in at:
            real.append([name, pos, at[school], 3 if year == "2028" else 2, round((83 if year == "2028" else 79) - rank * .03), ceiling(talent[k])])

    best = {}  # one man listed twice keeps his better rating
    for p in real:
        q = best.get((p[0], p[2]))
        if not q or p[4] > q[4]:
            best[p[0], p[2]] = p
    real = list(best.values())

    fresh, recruits, seen = [], collections.defaultdict(list), set()
    for year, players in classes.items():
        for rank, (name, pos, school) in enumerate(players):
            if name in seen:
                continue
            seen.add(name)
            if school.startswith("High school class of "):
                recruits[school[-4:]].append([name, pos])
            elif year == "2030" and school in at and (key(name), side(pos)) not in here:
                fresh.append([name, pos, at[school], rank])  # signed for 2027

    # Names for made-up players: real first and last names, mixed
    first, last = collections.Counter(), collections.Counter()
    for team in json.loads((ROOT / "otc.json").read_text(encoding="utf-8")).values():
        for p in team["pl"]:
            w = p[0].split()
            if len(w) == 2 and w[0].isalpha() and w[1].replace("-", "").isalpha():
                first[w[0]] += 1
                last[w[1]] += 1
    out = {"src": ea["src"], "teams": teams, "real": real, "fresh": fresh, "gone": gone, "recruits": recruits, "first": sorted(first), "last": sorted(last)}
    text = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
    (HERE / "data.js").write_text(
        "/* Built by build_data.py. Don't edit by hand. */\nvar CFB_DATA=" + text +
        ";\nif(typeof module!==\"undefined\")module.exports=CFB_DATA;\n", encoding="utf-8")
    print(len(teams), "teams,", len(real), "real players,", len(fresh), "signees,", len(gone), "gone,", {k: len(v) for k, v in recruits.items()},
          "recruits,", len(first), "x", len(last), "names")


if __name__ == "__main__":
    main()
