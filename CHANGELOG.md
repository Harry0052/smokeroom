# Changelog

## Unreleased

- Fixed: the demo renders when the browser blocks storage (it used to stay blank).
- Changed: the release workflow runs when the owner pushes a version tag; it no longer creates tags itself.

## 0.2.0 - 2026-12-04

- Live demo (GitHub Pages, deployed from `main`): held-out comparison on real Tellus indoor/outdoor PM2.5, explorable by episode, room, assumed air exchange and calibration share, with CSV download.
- Real-data ingest: `scripts/fetch_data.py` (SHA-256 manifest), `smokeroom.realdata`, `docs/data-sources.md`.
- `smokeroom.stats`: block-bootstrap intervals and paired comparison with a constant baseline.
- Real-data validation section in `docs/validation.md`; real fixture in `fixtures/real/`.
- Performance: timeline plan built once per trial, 0.083 s to 0.030 s per fit (`docs/PERFORMANCE.md`).
- Repo standards: CI with coverage and e2e, deploy and release workflows, Dependabot, issue/PR templates, code of conduct, foundation and architecture docs, third-party notices.

## 0.1.0

- Schema-1 hourly PM2.5 trials with a declared filtration schedule.
- One-zone mass balance, calibration-only fitting, and held-out MAE, bias, and usable fraction.
- Local `report.html` plus `result.json` save/load.
- Synthetic noiseless and noisy fixtures, and a negative-concentration rejection example.
- No real monitoring series and no room-safety rating.
