"""Independent check of season rain and hot days (src/lib/indices/season.ts), straight from the daily files.

Rain: sum of PRECTOTCORR, 1 Apr - 30 Sep, mm. Hot days: days with T2M_MAX > 30 C in the same days.
Prints 2026 and how many other seasons (1981-2025) were as bad or worse. Run: python scripts/check_rain_heat.py
"""
import datetime as dt
import json

for place in ("astana", "kokshetau", "kostanay", "petropavl"):
    with open(f"public/data/{place}.json", encoding="utf-8") as f:
        s = json.load(f)
    start = dt.date.fromisoformat(s["start"])
    rain, hot = {}, {}
    for i, (p, t) in enumerate(zip(s["prcp"], s["tmax"])):
        d = start + dt.timedelta(days=i)
        if 4 <= d.month <= 9:
            rain[d.year] = rain.get(d.year, 0) + p
            hot[d.year] = hot.get(d.year, 0) + (t > 30)
    rain = {y: round(v) for y, v in rain.items()}
    others = range(1981, 2026)
    print(place, "rain", rain[2026], "as dry or drier:", sum(rain[y] <= rain[2026] for y in others),
          "| hot", hot[2026], "as many or more:", sum(hot[y] >= hot[2026] for y in others),
          "| raw", s["prcp"][16161:16166], s["tmax"][16161:16166])
