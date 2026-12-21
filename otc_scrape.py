"""Collect current NFL contracts (cap number per season) from Over The Cap.

Usage: python otc_scrape.py <out.json>
"""
import json, re, sys, time, urllib.request
from bs4 import BeautifulSoup

BASE = "https://overthecap.com"
TEAMS = {
 "BUF":"Buffalo Bills","MIA":"Miami Dolphins","NE":"New England Patriots","NYJ":"New York Jets",
 "BAL":"Baltimore Ravens","CIN":"Cincinnati Bengals","CLE":"Cleveland Browns","PIT":"Pittsburgh Steelers",
 "HOU":"Houston Texans","IND":"Indianapolis Colts","JAX":"Jacksonville Jaguars","TEN":"Tennessee Titans",
 "DEN":"Denver Broncos","KC":"Kansas City Chiefs","LV":"Las Vegas Raiders","LAC":"Los Angeles Chargers",
 "DAL":"Dallas Cowboys","NYG":"New York Giants","PHI":"Philadelphia Eagles","WAS":"Washington Commanders",
 "CHI":"Chicago Bears","DET":"Detroit Lions","GB":"Green Bay Packers","MIN":"Minnesota Vikings",
 "ATL":"Atlanta Falcons","CAR":"Carolina Panthers","NO":"New Orleans Saints","TB":"Tampa Bay Buccaneers",
 "ARI":"Arizona Cardinals","LAR":"Los Angeles Rams","SF":"San Francisco 49ers","SEA":"Seattle Seahawks",
}
YEARS = list(range(2026, 2034))
SHOW = list(range(2026, 2031))

def get(path):
    req = urllib.request.Request(BASE + path, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8", "replace")

def money(s):
    s = s.strip()
    neg = s.startswith("-") or s.startswith("(")
    v = re.sub(r"[^\d]", "", s)
    if not v:
        return None
    v = int(v)
    return -v if neg else v

def pid(a):
    m = re.search(r"/player/[^/]+/(\d+)", a.get("href", "")) if a else None
    return m.group(1) if m else None

# Positions for every current contract
soup = BeautifulSoup(get("/contracts"), "html.parser")
POS = {}
for tr in soup.select("table tr")[1:]:
    tds = tr.find_all("td")
    if len(tds) < 3:
        continue
    i = pid(tds[0].find("a"))
    if i:
        POS[i] = tds[1].get_text(strip=True)
print("positions:", len(POS), file=sys.stderr)

out = {}
for abbr, name in TEAMS.items():
    time.sleep(1)
    slug = name.lower().replace(" ", "-")
    soup = BeautifulSoup(get("/salary-cap/" + slug), "html.parser")
    players, liab, space = {}, {}, {}
    for y in YEARS:
        sec = soup.find(id="y%d" % y)
        if not sec:
            continue
        txt = sec.get_text(" ", strip=True)
        m = re.search(r"Total Cap Liabilities:\s*(-?\(?\$[\d,]+\)?)", txt)
        if m: liab[y] = money(m.group(1))
        m = re.search(r"Team Cap Space:\s*(-?\(?\$[\d,]+\)?)", txt)
        if m: space[y] = money(m.group(1))
        for tbl in sec.select("table.contracted-players"):
            for tr in tbl.find_all("tr"):
                info = tr.find("td", class_="player-information")
                if not info:
                    continue
                a = info.find("a")
                i = pid(a) or info.get_text(strip=True)
                cap = None
                for td in tr.find_all("td"):
                    if not td.get("class") and "$" in td.get_text():
                        cap = money(td.get_text()); break
                if cap is None:
                    continue
                p = players.setdefault(i, {"n": info.get_text(strip=True), "pos": POS.get(i, "?"), "c": {}})
                p["c"][y] = cap
    pl = []
    for p in players.values():
        if not any(y in p["c"] for y in SHOW):
            continue
        thru = max(p["c"])
        pl.append([p["n"], p["pos"], [round(p["c"][y] / 1e6, 3) if y in p["c"] else 0 for y in SHOW], thru])
    pl.sort(key=lambda r: -max(r[2]))
    cap = [round((liab[y] + space[y]) / 1e6, 3) if y in liab and y in space else None for y in SHOW]
    out[abbr] = {"cap": cap, "liab": [round(liab[y] / 1e6, 3) if y in liab else None for y in SHOW], "pl": pl}
    print(abbr, len(pl), cap, file=sys.stderr)

# Sanity check before overwriting good data: a site change or a blocked request should fail loudly
total = sum(len(t["pl"]) for t in out.values())
assert len(POS) > 1000, "positions table looks empty (%d)" % len(POS)
assert all(len(t["pl"]) >= 30 for t in out.values()), "a team came back with too few players"
assert all(t["cap"][0] for t in out.values()), "missing current-season cap for a team"
print("players:", total, file=sys.stderr)

json.dump(out, open(sys.argv[1], "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
