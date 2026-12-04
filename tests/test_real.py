"""Real-data fixture, stats helpers and Tellus ingest rules."""

import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pytest

from smokeroom.analysis import evaluate_trial
from smokeroom.realdata import hour_grid, load_monthly, outdoor_series, rooms
from smokeroom.stats import block_bootstrap_ci, paired_comparison
from smokeroom.validate import load_trial

REAL = Path(__file__).resolve().parent.parent / "fixtures" / "real"


def test_real_fixture_matches_recorded_checksums():
    recorded = json.loads((REAL / "SOURCE.json").read_text())["fixture_sha256"]
    for name, digest in recorded.items():
        assert hashlib.sha256((REAL / name).read_bytes()).hexdigest() == digest


def test_real_fixture_runs_and_reports_metrics_together():
    result = evaluate_trial(load_trial(REAL / "measurements.csv", REAL / "config.json"))
    held = result["metrics"]["held_out"]
    assert held["state"] == "complete"
    assert held["n_rows"] == 120
    assert 0 < held["usable_fraction"] <= 1
    assert held["mae_ug_m3"] is not None and held["bias_ug_m3"] is not None


def test_changing_held_out_measurements_keeps_real_calibration(tmp_path):
    base = evaluate_trial(load_trial(REAL / "measurements.csv", REAL / "config.json"))
    lines = (REAL / "measurements.csv").read_text().splitlines()
    for index in range(len(lines) - 20, len(lines)):
        parts = lines[index].split(",")
        if parts[1]:
            parts[1] = f"{float(parts[1]) + 50:.4f}"
        lines[index] = ",".join(parts)
    changed = tmp_path / "m.csv"
    changed.write_text("\n".join(lines) + "\n")
    other = evaluate_trial(load_trial(changed, REAL / "config.json"))
    assert other["fit"]["parameters"] == base["fit"]["parameters"]
    assert (
        other["metrics"]["held_out"]["mae_ug_m3"]
        != base["metrics"]["held_out"]["mae_ug_m3"]
    )


def _monthly(tmp_path, rows):
    path = tmp_path / "m.csv"
    path.write_text(
        "deviceid,timestamp,pm2_5,temperature,humidity,co2\n"
        + "\n".join(f"{d},{t},{v},,," for d, t, v in rows)
        + "\n"
    )
    return path


def test_loader_keeps_first_repeat_and_leaves_gaps_missing(tmp_path):
    path = _monthly(
        tmp_path,
        [
            ("B", "2024-07-01 00:00:00+00:00", 10.0),
            ("B", "2024-07-01 00:00:00+00:00", 99.0),
            ("C", "2024-07-01 01:00:00+00:00", ""),
            ("C", "2024-07-01 02:00:00+00:00", 3.0),
        ],
    )
    series, dropped = load_monthly([path])
    assert dropped == 1
    assert series["B"][datetime(2024, 7, 1, tzinfo=timezone.utc)] == 10.0
    grid = hour_grid(datetime(2024, 7, 1, tzinfo=timezone.utc), 3)
    assert [series["C"].get(w) for w in grid] == [None, None, 3.0]
    assert outdoor_series(series, grid) == [10.0, None, None]
    assert rooms(series) == ["C"]


def test_block_bootstrap_interval_covers_mean_and_is_deterministic():
    values = np.sin(np.arange(200) / 7.0) + 2.0
    low, high = block_bootstrap_ci(values, block=12)
    assert low < values.mean() < high
    assert (low, high) == block_bootstrap_ci(values, block=12)


def test_paired_comparison_sign_and_row_check():
    model = np.array([1.0, -1.0, 1.0, -1.0] * 10)
    base = np.array([3.0, 3.0, -3.0, -3.0] * 10)
    out = paired_comparison(model, base, block=4)
    assert out["mae_model"] == 1.0 and out["mae_baseline"] == 3.0
    assert out["diff"] == 2.0 and out["diff_ci"][0] <= 2.0 <= out["diff_ci"][1]
    with pytest.raises(ValueError):
        paired_comparison(model, base[:-1])
