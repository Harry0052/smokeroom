"""Turn the Tellus campus monthly CSV files into schema-1 trials.

Rules, all recorded in ``docs/data-sources.md``:

* Outdoor reference = hourly mean of the sensors in ``OUTDOOR`` that report in
  that hour. Sensors outside ``OUTDOOR`` and ``EXCLUDED`` are candidate rooms.
* A repeated (device, timestamp) keeps the first row; the count is returned.
* A missing reading stays missing and is flagged ``missing``; nothing is filled.
"""

from __future__ import annotations

import csv
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

OUTDOOR = ("B", "S", "V")
# E tracks the other outdoor sensors less closely (r=0.81 vs >=0.98); R and N are
# not room-like (R has a wide temperature range, N reports for 15 days only).
EXCLUDED = ("E", "R", "N")
HEADER = "timestamp,indoor_pm25_ug_m3,outdoor_pm25_ug_m3,indoor_quality,outdoor_quality"


def load_monthly(paths: list[Path]) -> tuple[dict[str, dict[datetime, float]], int]:
    """Return ``{device: {utc_hour: pm2_5}}`` and the number of dropped repeats."""
    series: dict[str, dict[datetime, float]] = {}
    dropped = 0
    for path in paths:
        with path.open(newline="") as handle:
            for row in csv.DictReader(handle):
                when = datetime.fromisoformat(row["timestamp"]).astimezone(timezone.utc)
                device = series.setdefault(row["deviceid"], {})
                if when in device:
                    dropped += 1
                    continue
                if row["pm2_5"] != "":
                    device[when] = float(row["pm2_5"])
    return series, dropped


def hour_grid(start: datetime, hours: int) -> list[datetime]:
    return [start + timedelta(hours=i) for i in range(hours)]


def outdoor_series(series: dict, grid: list[datetime]) -> list[float | None]:
    out = []
    for when in grid:
        vals = [series[d][when] for d in OUTDOOR if d in series and when in series[d]]
        out.append(sum(vals) / len(vals) if vals else None)
    return out


def rooms(series: dict) -> list[str]:
    skip = set(OUTDOOR) | set(EXCLUDED)
    return sorted(d for d in series if d not in skip)


def write_trial(
    directory: Path,
    trial_id: str,
    grid: list[datetime],
    indoor: list[float | None],
    outdoor: list[float | None],
    calibration_hours: int,
    air_exchange_per_h: float,
) -> tuple[Path, Path]:
    """Write measurements.csv and config.json; return their paths."""
    directory.mkdir(parents=True, exist_ok=True)
    lines = [HEADER]
    for when, i, o in zip(grid, indoor, outdoor):
        lines.append(
            ",".join(
                [
                    when.isoformat(),
                    "" if i is None else f"{i:.4f}",
                    "" if o is None else f"{o:.4f}",
                    "missing" if i is None else "ok",
                    "missing" if o is None else "ok",
                ]
            )
        )
    measurements = directory / "measurements.csv"
    measurements.write_text("\n".join(lines) + "\n")
    first = next(v for v in indoor if v is not None)
    config = {
        "schema_version": "1",
        "trial_id": trial_id,
        "timezone": "UTC",
        "room_volume_m3": 100.0,
        "initial_indoor_ug_m3": first,
        "parameters": {
            "penetration": 0.5,
            "air_exchange_per_h": air_exchange_per_h,
            "deposition_per_h": 1.0,
        },
        "parameter_bounds": {
            "penetration": [0.0, 1.0],
            "air_exchange_per_h": [0.05, 10.0],
            "deposition_per_h": [0.0, 20.0],
            "filtration_per_h": [0.0, 10.0],
        },
        "fit_parameters": ["penetration", "deposition_per_h"],
        "filtration_schedule": [
            {
                "start": grid[0].isoformat(),
                "end": grid[-1].isoformat(),
                "filtration_per_h": 0.0,
            }
        ],
        "calibration_end": grid[calibration_hours].isoformat(),
        "limits": {
            "max_rows": 10000,
            "max_bytes": 2000000,
            "min_concentration_ug_m3": 0.0,
            "max_concentration_ug_m3": 2000.0,
        },
    }
    cfg = directory / "config.json"
    cfg.write_text(json.dumps(config, indent=1) + "\n")
    return measurements, cfg
