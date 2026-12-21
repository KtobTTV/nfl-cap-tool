# NFL cap field

An interactive NFL salary cap explorer. Pick any of the 32 teams and a season (2026–2030) to see:

- **Field view**: offense or defense laid out on a field, with each position's players and cap hits.
- **List view**: every player under contract, grouped by position, with their cap hit for each season and unit totals.
- **Cap tracker**: offense, defense, and everything else against the salary cap, plus cap space.

Open it: https://ktobttv.github.io/nfl-cap-tool/

## Data

- Contracts and cap numbers come from [Over The Cap](https://overthecap.com). The date on the page shows when they were pulled.
- The cap for 2026–2027 is each team's adjusted cap, and 2028 is Over The Cap's projection. 2029–2030 are estimates (+5% a year).
- Jerseys on the field are filled by cap hit, not the team's actual depth chart.
- Team logos load from ESPN's image server. They are the property of their teams and the NFL.

## Refreshing the data

A GitHub Action (`.github/workflows/refresh-data.yml`) pulls fresh contracts every Monday and republishes the site when anything changed. To refresh right away, open the **Actions** tab, pick **Refresh contract data**, and click **Run workflow**.

To refresh by hand instead:

Requires Python 3 with `beautifulsoup4`.

```
python otc_scrape.py otc.json
python build_page.py
```

Then commit and push `index.html` and `otc.json`.
