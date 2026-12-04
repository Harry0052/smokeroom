# Foundation

Checked 2026-12-04 with `gh api search/repositories` (stars, last push, licence as reported by GitHub).

| Choice | Evidence | Role | Why |
| --- | --- | --- | --- |
| NumPy 1.26.4 | numpy/numpy, 33,626 stars, pushed 2026-12-03, BSD-3-Clause (GitHub reports NOASSERTION because of bundled notices) | arrays, block bootstrap | standard, already pinned |
| SciPy 1.14.1 | scipy/scipy, 15,281 stars, pushed 2026-12-03, BSD-3-Clause | `least_squares` (trust-region, bounded) for calibration | bounded nonlinear fit without custom code |
| pytest 9.2.0 / pytest-cov 7.1.0 | pytest-dev/pytest 14,865 stars, MIT; pytest-cov 2,084 stars, MIT | tests, coverage | standard |
| Chart.js 4.6.2 (demo) | MIT per its package metadata | charts, bundled (no CDN) | small, accessible canvas charts |
| Tellus campus dataset | see `data-sources.md` | real paired indoor/outdoor PM2.5 | the only reachable, openly licensed paired series found |

Reference models, not dependencies:

- NIST CONTAM is a multizone airflow and contaminant model. SmokeRoom is deliberately one zone, so
  it implements the one-zone mass balance directly and does not call CONTAM. Multiroom airflow is out of scope.
- The NIST wildland-urban-interface manufactured-home study repository (clone inspected, scripts only,
  no data in it) analyses indoor smoke decay and clean-air delivery rates in a test house. It is a
  relevant reference for future decay-rate validation; its data are not used here and its licence was not reviewed.

Rejected: EPA AQS and AirNow (outdoor only, no paired indoor series); PurpleAir (needs an API key/account,
which this work may not create); Zenodo and Kaggle indoor/outdoor sets (hosts unreachable from the build environment).
