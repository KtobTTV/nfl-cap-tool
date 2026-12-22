"""Re-embed otc.json into index.html as window.REAL.

Usage (after refreshing the data):
    python otc_scrape.py otc.json
    python build_page.py
"""
import json, re, datetime, pathlib

here = pathlib.Path(__file__).parent
page = here / "index.html"
html = page.read_text(encoding="utf-8")

data = {"asOf": datetime.date.today().isoformat(), "src": "Over The Cap",
        "teams": json.loads((here / "otc.json").read_text(encoding="utf-8"))}
lc = here / "league_cap.json"
if lc.exists():
    data["lc"] = json.loads(lc.read_text(encoding="utf-8"))
# Void years aren't real seasons: note the first one, so the page ends the contract the year before it
detail = json.loads((here / "otc_detail.json").read_text(encoding="utf-8"))
for abbr, t in data["teams"].items():
    for r in t["pl"]:
        v = [int(y) for y, d in detail.get(abbr, {}).get(r[4], {}).items() if d[15] == 1]
        if v:
            r[5:] = [r[5] if len(r) > 5 else "", {"v": min(v)}]
tag = '<script id="real-data">window.REAL=' + json.dumps(data, separators=(",", ":"), ensure_ascii=False) + ";</script>"
html, n = re.subn(r'<script id="real-data">.*?</script>', lambda m: tag, html, count=1, flags=re.S)
assert n == 1, "data tag not found in index.html"
page.write_text(html, encoding="utf-8")
print("ok", len(html))
