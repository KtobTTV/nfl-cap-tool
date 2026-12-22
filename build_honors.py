"""All-Pro and Pro Bowl selections by season, used by contract_model.py as a measure of quality
that snap counts and box scores miss (above all for linemen and corners).

Usage:
    python build_honors.py            refreshes the current and previous season
    python build_honors.py --all      rebuilds every season since 2012

Reads Wikipedia's "<year> All-Pro Team" and "<year> Pro Bowl" pages in one request.
Writes honors.json: {season: [[name, position groups, score]]}, score 3 = AP first team,
2 = AP second team, 1 = Pro Bowl, 0.5 = Pro Bowl alternate. A season is only stored once its
All-Pro team is out (January), so a half-announced season never counts.
"""
import json, pathlib, re, sys, time, urllib.parse, urllib.request
here = pathlib.Path(__file__).parent
OUT = here / "honors.json"
ROW = [("quarterback", "QB"), ("halfback", "RB FB"), ("running back", "RB FB"), ("fullback", "RB FB TE"),
       ("wide receiver", "WR"), ("flex", "WR RB TE"), ("tight end", "TE"), ("defensive tackle", "IDL EDGE"),
       ("defensive end", "EDGE IDL"), ("edge", "EDGE IDL LB"), ("interior", "IDL EDGE"), ("nose", "IDL"),
       ("tackle", "OT IOL"), ("guard", "OT IOL"), ("center", "IOL OT"), ("lineman", "IDL EDGE OT IOL"),
       ("linebacker", "EDGE LB IDL"), ("cornerback", "CB S"), ("defensive back", "CB S"), ("safety", "CB S"),
       ("safeties", "CB S"), ("kicker", "ST"), ("punter", "ST")]


def pages(titles):
    got, more = {}, {}
    while True:
        q = dict(action="query", titles="|".join(titles), prop="revisions", rvprop="content", rvslots="main",
                 format="json", formatversion=2, maxlag=5, **more)
        req = urllib.request.Request("https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode(q),
                                     headers={"User-Agent": "nfl-cap-tool"})
        with urllib.request.urlopen(req, timeout=60) as r:
            d = json.loads(r.read())
        if "error" in d:
            raise RuntimeError(d["error"])
        for p in d["query"]["pages"]:
            if p.get("revisions"):
                got[p["title"]] = p["revisions"][0]["slots"]["main"]["content"]
        if "continue" not in d:
            return got
        more = d["continue"]
        time.sleep(3)


def rows(text):
    for t in re.findall(r"\{\|.*?\n\|\}", text, re.S):
        for r in re.split(r"\n\|-[^\n]*", t):
            cells = []
            for ln in r.split("\n"):
                if re.match(r"^\|[^}+]|^\|$", ln):
                    cells += ln[1:].split("||")
                elif cells:
                    cells[-1] += "\n" + ln
            if len(cells) > 1:
                head = re.sub(r"(align|style)=[^|]*\|", "", cells[0].lower())
                if "return" in head or "special team" in head or "long snapper" in head:
                    continue
                g = next((v for k, v in ROW if k in head), None)
                if g:
                    yield g, cells


def names(cell):
    cell = re.sub(r"<ref[^>]*/>|<ref.*?</ref>|\[\[File:[^\]]*\]\]", "", cell, flags=re.S)
    for part in re.split(r"<br\s*/?>|\n", cell, flags=re.I):
        m = re.search(r"\[\[([^\]|]+)(?:\|([^\]]+))?\]\]", part)
        if m and "season" not in m[1]:
            yield re.sub(r"\s*\(.*?\)", "", m[2] or m[1]).strip()[:40], part


def season(y, got):
    ap = got.get(f"{y} All-Pro Team", "")
    pb = got.get(f"{y + 1} Pro Bowl Games") or got.get(f"{y + 1} Pro Bowl") or ""
    best = {}
    def add(n, g, s):
        best[(n, g)] = max(s, best.get((n, g), 0))
    for g, c in rows(ap):
        for cell in c[1:3]:
            for n, part in names(cell):
                s = 3 if re.search(r"\bAP\b(?!-2)", part) else 2 if "AP-2" in part else 0
                if s:
                    add(n, g, s)
    if sum(s == 3 for s in best.values()) < 18:
        return None
    for g, c in rows(pb):
        for i, cell in enumerate(c[1:4]):
            for n, part in names(cell):
                add(n, g, .5 if i == 2 or "eplacement" in part else 1)
    return sorted([n, g, s] for (n, g), s in best.items())


def main():
    now = json.loads((here / "profiles" / "meta.json").read_text(encoding="utf-8"))["season"]
    ys = range(2012, now + 1) if "--all" in sys.argv else range(now - 1, now + 1)
    out = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}
    got = pages([f"{y} All-Pro Team" for y in ys] + [f"{y + 1} Pro Bowl" + (" Games" if y >= 2022 else "") for y in ys])
    for y in ys:
        s = season(y, got)
        if s:
            out[str(y)] = s
    assert out, "no honors read"
    OUT.write_text("{\n" + ",\n".join(f'"{y}":' + json.dumps(out[y], ensure_ascii=False, separators=(",", ":"))
                                     for y in sorted(out)) + "\n}\n", encoding="utf-8", newline="\n")
    print("honors:", {y: len(v) for y, v in sorted(out.items())})


if __name__ == "__main__":
    main()
