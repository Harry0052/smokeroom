"""Cut the small real-data fixture used by the tests from the Tellus raw files.

Room C, 240 hours from 2024-07-25 00:00 UTC, outdoor reference = mean of B, S, V.
"""

from __future__ import annotations

import hashlib
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from smokeroom.realdata import hour_grid, load_monthly, outdoor_series, write_trial  # noqa: E402

START = datetime(2024, 7, 25, tzinfo=timezone.utc)
HOURS = 240


def main() -> None:
    manifest = json.loads((ROOT / "data/MANIFEST.json").read_text())["files"]
    series, _ = load_monthly(
        [ROOT / "data/raw/2024-07.csv", ROOT / "data/raw/2024-08.csv"]
    )
    grid = hour_grid(START, HOURS)
    out = ROOT / "fixtures" / "real"
    meas, cfg = write_trial(
        out,
        "tellus-C-2024-07-25",
        grid,
        [series["C"].get(w) for w in grid],
        outdoor_series(series, grid),
        calibration_hours=120,
        air_exchange_per_h=1.0,
    )
    sums = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in (meas, cfg)}
    (out / "SOURCE.json").write_text(
        json.dumps(
            {
                "source": "Tellus indoor-outdoor-commercial-campus (MIT), room C, outdoor = mean of B,S,V",
                "source_files": {
                    m: manifest[m]["sha256"] for m in ("2024-07", "2024-08")
                },
                "fixture_sha256": sums,
            },
            indent=1,
        )
        + "\n"
    )


if __name__ == "__main__":
    main()
