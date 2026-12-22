"""How close were the saved prices? Compares every file in price_history/ with the deals players really signed.

Usage: python grade_prices.py        prints one line per saved month, once that spring's deals are in nflverse's contract file
"""
import io, json, pathlib, urllib.request
import numpy as np, pandas as pd
import contract_model as m


def main():
    files = sorted((m.here / "price_history").glob("*/*.json"))
    hc = pd.read_parquet(io.BytesIO(m.fetch("contracts/historical_contracts.parquet")), columns=["otc_id", "year_signed", "years", "apy", "apy_cap_pct", "guaranteed", "value", "contract_history"])
    rows = []
    for x in hc.dropna(subset=["contract_history"]).drop_duplicates("otc_id").itertuples():
        for c in x.contract_history:
            if c.get("year_signed") and c.get("apy") and c["contract_type"] in ("UFA", "Extension"):
                rows.append((int(x.otc_id), int(c["year_signed"]), c["apy"], c["yrs"], c["guarantees"] or 0, c["total"] or 0))
    D = pd.DataFrame(rows, columns=["id", "Y", "apy", "yrs", "gtd", "total"]).sort_values("apy").drop_duplicates(["id", "Y"], keep="last")
    cap = {int(y): v for y, v in json.loads((m.here / "league_cap.json").read_text(encoding="utf-8")).items()}
    for f in files:
        s = json.loads(f.read_text(encoding="utf-8"))
        d = D[D.Y == s["y"]].copy()
        d = d[d.id.astype(str).isin(s["e"])]
        if len(d) < 20:
            print(f"{s['saved']}: only {len(d)} of these players have signed for {s['y']} so far, too few to grade")
            continue
        e = np.array([s["e"][str(i)] for i in d.id], float)
        big = (d.apy >= 5).values
        for name, col in (("model alone", 0), ("published", 1)):
            est = e[:, col] * cap[s["y"]]
            miss = np.abs(est - d.apy.values)
            print(f"{s['saved']} {name}: {len(d)} deals, average miss ${miss.mean():.2f}M; {big.sum()} deals of $5M+, average miss ${miss[big].mean():.2f}M, within 25%: {np.mean(np.abs(est / d.apy.values - 1)[big] <= .25):.0%}")


if __name__ == "__main__":
    main()
