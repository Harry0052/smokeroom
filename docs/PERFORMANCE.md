# Performance

Measured with `scripts/profile_engine.py` on the real Tellus window used by the
demo (room M, 624 hourly rows from 2023-11-25, 312 calibration rows, declared
air exchange 1 1/h, fitting penetration and deposition). Host: the shared
4-CPU Linux build container, CPython 3.12, NumPy 1.26.4, SciPy 1.14.1. Timing
is the median of 5 calls of `evaluate_trial`; the profile is `cProfile`.

## Profile before the change (cumulative, one call)

| function | calls | cumulative |
| --- | ---: | ---: |
| `_fit` | 1 | 0.388 s |
| `_residuals` | 92 | 0.371 s |
| `_timeline` | 94 | 0.367 s (0.081 s own time) |
| `model.step_concentration` | 58,562 | 0.203 s |

Top hotspot: `_timeline` is rebuilt for every objective evaluation (94 times in
one fit plus the 7x7 identifiability grid). Each rebuild re-sorted the rows,
re-derived the step lengths, re-scanned the filtration schedule and re-validated
every input of every step.

## Change

`_plan` builds the parameter-independent structure (sorted instants, step
lengths, outdoor values, filtration rate) once per trial. `_timeline` validates
the parameters once, then calls `model.advance`, the same closed-form step
without the per-call input checks. `step_concentration` is unchanged for
callers and tests: it is `check_step_inputs` followed by `advance`.

## Result

| measure | before | after |
| --- | ---: | ---: |
| `evaluate_trial`, median of 5 | 0.083 s | 0.030 s |
| profiled function calls | 1,327,519 | 219,991 |
| `scripts/build_demo_data.py` (204 engine runs, wall) | 21.2 s | 11.1 s |

All 29 tests, including the analytic decay and steady-state checks, pass
unchanged. Reproduce: `python scripts/profile_engine.py` and `--profile`.
