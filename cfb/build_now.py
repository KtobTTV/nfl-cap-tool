"""Build now.js: who has said he's entering the transfer portal, and the committee's last top 25.

Both are kept by hand in now_public.txt. This matches the names to the players in data.js and lists any it can't find.
Run it after build_data.py: python cfb/build_now.py
"""
import collections
import difflib
import json
import pathlib

from build_data import HERE, key, leaving

AS_OF = "2026-12-23"


def main():
    text = (HERE / "data.js").read_text(encoding="utf-8")
    data = json.loads(text[text.index("{"):text.rindex(";\nif")])
    espn = {t[3]: t[0] for t in data["teams"]}
    here = collections.defaultdict(dict)
    for name, _, school, *_ in data["real"]:
        here[school][key(name)] = name
    schools = {t[0] for t in data["teams"]}
    out, rank, missing = {}, [], []
    for line in (HERE / "now_public.txt").read_text(encoding="utf-8").splitlines():
        if line.startswith("rank|"):
            rank = [espn[int(n)] for n in line[5:].split()]
    for school, names in leaving():
        if school not in schools:
            missing.append(f"no school {school}")
            continue
        for name in names:
            found = here[school].get(key(name))
            if found:
                out.setdefault(school, []).append(found)
            else:
                near = difflib.get_close_matches(key(name), here[school], 1, .8)
                missing.append(f"{name} ({school})" + (f", maybe {here[school][near[0]]}" if near else ""))
    (HERE / "now.js").write_text(
        "/* Built by build_now.py from now_public.txt. Don't edit by hand. */\nvar CFB_NOW=" +
        json.dumps({"asof": AS_OF, "rank": rank, "out": out}, ensure_ascii=False, separators=(",", ":")) +
        ";\nif(typeof module!==\"undefined\")module.exports=CFB_NOW;\n", encoding="utf-8")
    print(sum(map(len, out.values())), "players in the portal,", len(rank), "ranked teams")
    for m in missing:
        print("  not found:", m)


if __name__ == "__main__":
    main()
