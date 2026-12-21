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
tag = '<script id="real-data">window.REAL=' + json.dumps(data, separators=(",", ":"), ensure_ascii=False) + ";</script>"
html, n = re.subn(r'<script id="real-data">.*?</script>', lambda m: tag, html, count=1, flags=re.S)
assert n == 1, "data tag not found in index.html"
page.write_text(html, encoding="utf-8")
print("ok", len(html))
