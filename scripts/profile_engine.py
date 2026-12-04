"""Time and profile evaluate_trial on a real 624-hour Tellus window (room M, a=1).

python scripts/profile_engine.py [--profile]
"""

from __future__ import annotations

import argparse
import cProfile
import pstats
import statistics
import sys
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from smokeroom.analysis import evaluate_trial  # noqa: E402
from smokeroom.realdata import hour_grid, load_monthly, outdoor_series, write_trial  # noqa: E402
from smokeroom.validate import load_trial  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--profile", action="store_true")
    parser.add_argument("--repeat", type=int, default=5)
    args = parser.parse_args()
    series, _ = load_monthly(sorted((ROOT / "data/raw").glob("2023-1*.csv")))
    grid = hour_grid(datetime(2023, 11, 25, tzinfo=timezone.utc), 624)
    with tempfile.TemporaryDirectory() as tmp:
        meas, cfg = write_trial(
            Path(tmp),
            "perf",
            grid,
            [series["M"].get(w) for w in grid],
            outdoor_series(series, grid),
            312,
            1.0,
        )
        loaded = load_trial(meas, cfg)
        if args.profile:
            profiler = cProfile.Profile()
            profiler.runcall(evaluate_trial, loaded)
            pstats.Stats(profiler).sort_stats("cumulative").print_stats(8)
            return
        times = []
        for _ in range(args.repeat):
            start = time.perf_counter()
            evaluate_trial(loaded)
            times.append(time.perf_counter() - start)
        print(
            f"evaluate_trial 624 rows: median {statistics.median(times):.3f}s min {min(times):.3f}s over {args.repeat} runs"
        )


if __name__ == "__main__":
    main()
