# SmokeRoom

[![Live demo](https://img.shields.io/badge/live%20demo-open-1f5fd1)](https://harry0052.github.io/smokeroom/)
[![CI](https://github.com/Harry0052/smokeroom/actions/workflows/ci.yml/badge.svg)](https://github.com/Harry0052/smokeroom/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Release](https://img.shields.io/github/v/release/Harry0052/smokeroom)](https://github.com/Harry0052/smokeroom/releases)
[![Coverage](https://img.shields.io/endpoint?url=https://harry0052.github.io/smokeroom/badges/coverage.json)](https://harry0052.github.io/smokeroom/)

**Live demo: <https://harry0052.github.io/smokeroom/>**

Fit a one-zone indoor PM2.5 filtration model on part of a real indoor/outdoor record, then compare it with the held-out hours, with error metrics, bootstrap intervals and an explicit "weak comparison" flag.

![SmokeRoom demo](docs/assets/demo.png)

Retrospective evaluation only. A modelled concentration is not a room-safety rating, and the tool does not say whether to stay or leave. Research software, not advice.

## Features

- Schema-1 trials: timestamped indoor and outdoor PM2.5, declared filtration schedule, traceable quality flags (absent sensor, duplicate, timezone offset).
- Exact closed-form one-zone mass balance, checked against analytic decay and steady state.
- Calibration-only fitting (bounded least squares) with an identifiability check; held-out MAE, bias and usable fraction reported together.
- Block-bootstrap intervals and a paired comparison against a constant baseline (`src/smokeroom/stats.py`).
- Real data: the Tellus campus indoor/outdoor PM2.5 dataset (MIT), fetched with checksum verification (`docs/data-sources.md`).
- Interactive demo: episode, room, assumed air exchange and calibration share; charts, table, CSV download. Modelled lines are labelled simulated; aggregate validation is in `docs/validation.md`.

```mermaid
flowchart LR
  F[fetch_data.py] --> R[real monthly CSV] --> D[realdata.py] --> V[validate.py] --> A[analysis.py + model.py] --> S[stats.py] --> J[episodes.json] --> W[demo site]
  A --> C[cli: result.json, report.html]
```

## Quickstart

```bash
make install && make demo      # fetch real data, run the engine, build and serve the demo
```

Other commands: `make lint`, `make test`, `make e2e`, `make fetch-data`, `make screenshot`. The demo is deployed from `main` to GitHub Pages by `.github/workflows/deploy-demo.yml`.

## Tests

```bash
make lint && make test     # ruff, then pytest with line coverage
make e2e                   # Playwright against the locally built demo
```

The unit suite covers the analytic checks (decay, steady state), quality flags, calibration isolation and the real-data ingest; the end-to-end suite asserts the held-out metrics the demo shows for the real Tellus windows.

## Tech stack

Python 3.11+, NumPy, SciPy, pytest; demo in Vite, TypeScript and Chart.js (bundled, no CDN); Playwright for end-to-end tests. Licenses of every direct dependency: `THIRD_PARTY_NOTICES.md`. Design notes: `docs/foundation.md`, `docs/ARCHITECTURE.md`, `docs/PERFORMANCE.md`.

## Roadmap

Declared air-cleaner schedules from field studies with a known filtration intervention; indoor-source terms; Pyodide in-browser execution.

## Contributing

See `CONTRIBUTING.md` and `CODE_OF_CONDUCT.md`.

## Command-line use

### Prerequisites

Verified on Ubuntu with CPython 3.12. The same commands are the supported
path for CPython 3.11 or newer. Windows virtual environments use
`.venv\Scripts\` instead of `.venv/bin/`. No other platform is part of the
recorded check.

Pinned runtime packages, from `pyproject.toml`:

- NumPy 1.26.4
- SciPy 1.14.1

Development checks also install pytest 9.2.0 and ruff 0.8.6. The CLI downloads nothing; `scripts/fetch_data.py` does, for the demo.

### Install

```bash
python3 -m venv .venv
.venv/bin/pip install -e ".[dev]"
.venv/bin/ruff check src tests scripts
.venv/bin/pytest
```

### Fixture demo

After that install, one command runs the noiseless fixture:

```bash
.venv/bin/python -m smokeroom run \
  --measurements fixtures/noiseless/measurements.csv \
  --config fixtures/noiseless/config.json \
  --output outputs/noiseless
```

Expected result: fitted penetration `0.8`, deposition `0.2` 1/h, held-out
usable fraction `1` (3 of 3), and held-out MAE and bias within `1e-6` µg/m³
of zero. The report is `outputs/noiseless/report.html`. The machine-readable
copy is `outputs/noiseless/result.json`. Reload that file with:

```bash
.venv/bin/python -m smokeroom show outputs/noiseless/result.json
```

`run` writes three files in the output directory:

- `result.json` — configuration, parameter assumptions, row residuals, and held-out MAE, bias, and usable fraction
- `summary.txt` — the same rows in a short text form
- `report.html` — alignment, a timeline with gaps and the held-out window marked, and the residual table

Standard output is the JSON result. A one-line `diagnostic:` note goes to standard error. `show` loads `result.json` and prints the text summary. `--help` lists the commands. Exit 0 means the command finished, and exit 2 means the input or saved file was rejected.

On this noiseless trial the fitted penetration and deposition stay at the
declared 0.8 and 0.2 1/h, and the predicted indoor series matches
`fixtures/oracle/noiseless.md` within 1e-6 µg/m³. Held-out MAE and bias are
about 0, and the usable fraction is 1. The noisy trial is the partial case:
it keeps a missing comparison and a large held-out residual, and the report
labels that comparison weak.

`validate` prints a JSON summary and exits 0 when the trial matches schema 1.
A rejected trial prints `category: message` on standard error and exits 2.
The negative indoor fixture is the labeled invalid example:

```bash
.venv/bin/python -m smokeroom validate \
  --measurements fixtures/invalid/negative_indoor.csv \
  --config fixtures/invalid/config.json
```

Input and output shapes are in `docs/schema.md`. The closed-form reference
for the noiseless trial is in `fixtures/oracle/noiseless.md`. Generation
notes, the seed, and file checksums are in `fixtures/MANIFEST.json`.

### Fixture terms

The `noiseless` and `noisy` trials in `fixtures/` are original synthetic series released
under CC0-1.0, used only as analytic test inputs. The noisy trial uses random seed
`20241123` only for its Gaussian noise. `fixtures/real/` is cut from the Tellus data (MIT);
source and checksums are in `fixtures/real/SOURCE.json`. The demo shows real data only.

## License and changes

The program is MIT. See `LICENSE`, `CHANGELOG.md`, `CONTRIBUTING.md`, and
`SECURITY.md`. Current version: 0.2.0.

## Scope

Retrospective evaluation of one well-mixed room. Filtration comparisons
depend on the declared schedule and the mass-balance assumptions. Live
safety classification, exposure prescriptions, sensor control, and
multiroom airflow are out of scope.
