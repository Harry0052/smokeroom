"""Small inference helpers for held-out comparisons. NumPy only.

The block bootstrap resamples contiguous blocks of hourly residuals because
neighbouring residuals of a mass-balance model are strongly autocorrelated,
so an i.i.d. bootstrap would give intervals that are too narrow.
"""

from __future__ import annotations

import numpy as np


def block_bootstrap_ci(
    values: np.ndarray,
    statistic=np.mean,
    block: int = 24,
    reps: int = 2000,
    level: float = 0.95,
    seed: int = 20261203,
) -> tuple[float, float]:
    """Percentile interval of ``statistic`` under a moving-block bootstrap."""
    values = np.asarray(values, dtype=float)
    n = len(values)
    if n == 0:
        raise ValueError("block_bootstrap_ci needs at least one value")
    block = max(1, min(block, n))
    rng = np.random.default_rng(seed)
    n_blocks = -(-n // block)
    starts = rng.integers(0, n - block + 1, size=(reps, n_blocks))
    index = (starts[:, :, None] + np.arange(block)).reshape(reps, -1)[:, :n]
    stats = np.apply_along_axis(statistic, 1, values[index])
    alpha = (1.0 - level) / 2.0
    low, high = np.quantile(stats, [alpha, 1.0 - alpha])
    return float(low), float(high)


def paired_comparison(
    model_error: np.ndarray, baseline_error: np.ndarray, **kwargs
) -> dict:
    """Compare absolute errors of a model and a baseline on the same rows.

    ``diff`` is baseline MAE minus model MAE (positive favours the model).
    ``effect_size`` is the paired Cohen's d of the absolute-error differences.
    The interval for ``diff`` is a block-bootstrap percentile interval.
    """
    model_abs = np.abs(np.asarray(model_error, dtype=float))
    base_abs = np.abs(np.asarray(baseline_error, dtype=float))
    if model_abs.shape != base_abs.shape:
        raise ValueError("model and baseline errors must cover identical rows")
    delta = base_abs - model_abs
    spread = float(np.std(delta, ddof=1)) if len(delta) > 1 else 0.0
    low, high = block_bootstrap_ci(delta, **kwargs)
    return {
        "mae_model": float(np.mean(model_abs)),
        "mae_baseline": float(np.mean(base_abs)),
        "diff": float(np.mean(delta)),
        "diff_ci": [low, high],
        "effect_size": float(np.mean(delta) / spread) if spread > 0 else 0.0,
    }
