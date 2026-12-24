"""Independent check of bestSowing (src/lib/crops/frost.ts), straight from daily T2M_MIN, no shared code.

For every sowing date 1 Apr - 30 Jun: count complete years whose `days` days from sowing on have no day below 0 C.
Prints the best count and its dates per place and crop length. Run: python scripts/check_best_sowing.py
"""
import datetime as dt
import json

ONE = dt.timedelta(days=1)
for place in ("astana", "kokshetau", "kostanay", "petropavl"):
    with open(f"public/data/{place}.json", encoding="utf-8") as f:
        s = json.load(f)
    start = dt.date.fromisoformat(s["start"])
    tmin = {start + i * ONE: v for i, v in enumerate(s["tmin"])}
    years = [y for y in range(1981, 2027)
             if all(tmin.get(dt.date(y, 1, 1) + i * ONE) is not None for i in range((dt.date(y + 1, 1, 1) - dt.date(y, 1, 1)).days))]
    out = []
    # 120 is a round number for the test; the rest are the advised crops' middle days (src/lib/crops/crops.ts).
    for days in (120, 110, 100, 108, 94, 105, 80):
        best = {}
        for doy in range(91, 182):
            ok = sum(all(tmin[dt.date(y, 1, 1) + (doy - 1 + i) * ONE] >= 0 for i in range(days)) for y in years)
            best.setdefault(ok, []).append(doy)
        top = max(best)
        out.append(f"{days}d: {top}/{len(years)} on doy {best[top]}")
    print(place, "|", " | ".join(out))
