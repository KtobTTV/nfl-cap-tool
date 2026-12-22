"""Build the draft classes after this one (classes.json) and top up this year's board (draft.json).

    python build_classes.py <lists_dir>

lists_dir has a folder per draft year (2027, 2028, ...). Each .txt file in it is one list in rank order,
"name|position|school" per entry, split by new lines or semicolons. The file name says what kind of list it is:
    draft-*     early draft boards and mock drafts, which already weigh how a player has produced in college (counts double)
    board-*     this year's public big boards
    recruits-*  high school recruiting rankings (stars)
    honors*     freshman All-America teams: a flat bonus, the order doesn't matter
As in build_draft.py, the lists are read by hand and not committed. Only names, positions, schools and our own
combined order are kept.

The first folder's year must be draft.json's: its players go after the ones already there, up to BOARD in all.
Later years are cut to BOARD too. A player is only ever in one class, the earliest one that lists him.
How sure the order is for each year, and the luck that changes it from run to run, is in index.html (CLW, classFor).
"""
import json, sys
from pathlib import Path
from build_draft import HERE, POS, clean_name, key

BOARD = 288      # a full draft is 224 picks; this leaves a choice at the last one
WEIGHT = {"draft": 2, "board": 1, "recruits": 1}
HONOR = .03      # about what the 18th spot on a recruiting ranking is worth


def combine(folder, skip):
    """Every player in a year's lists, best first. A spot counts for less the further down it is"""
    score, info = {}, {}
    for f in sorted(folder.glob("*.txt")):   # draft boards come first, so a transfer's new school wins
        kind = f.stem.split("-")[0]
        rows = [r.split("|") for r in f.read_text(encoding="utf-8").replace("\n", ";").split(";") if r.strip()]
        for rank, (name, pos, school) in enumerate(rows, 1):
            k = key(name)
            if k in skip:
                continue
            info.setdefault(k, [clean_name(name), POS[pos.strip().upper()], school.strip()])
            score[k] = score.get(k, 0) + (HONOR if kind == "honors" else WEIGHT[kind] / (rank + 15))
    order = sorted(info, key=lambda k: -score[k])
    skip.update(order)
    return [info[k] for k in order]


def main():
    years = sorted(d for d in Path(sys.argv[1]).iterdir() if d.is_dir() and d.name.isdigit())
    path = HERE / "draft.json"
    draft = json.loads(path.read_text(encoding="utf-8"))
    assert years and int(years[0].name) == draft["year"], "the first folder must be this year's draft"
    seen = {key(p[0]) for p in draft["pr"]}
    extra = combine(years[0], seen)
    draft["pr"] = (draft["pr"] + extra)[:max(BOARD, len(draft["pr"]))]
    classes = {d.name: combine(d, seen)[:BOARD] for d in years[1:]}
    for y, c in classes.items():
        assert len(c) == BOARD, f"{y} has {len(c)} players, fewer than {BOARD}, so the end of its board would be made up"
    path.write_text(json.dumps(draft, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    (HERE / "classes.json").write_text(json.dumps(classes, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    print(draft["year"], len(draft["pr"]), {y: len(c) for y, c in classes.items()})


if __name__ == "__main__":
    main()
