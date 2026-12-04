# SmokeRoom

Retrospective one-zone indoor PM2.5 model vs held-out real measurements. Not a safety tool.

## Commands
- Install: `make install` (venv + `pip install -e ".[dev]"` + `npm ci` in `demo/`)
- Lint: `make lint` (ruff check + format check)
- Test + coverage: `make test`
- Build wheel: `make build`
- Fetch real data (SHA-256 verified): `make fetch-data` (to `data/raw`, git-ignored)
- Demo data (runs the real engine): `python scripts/build_demo_data.py`
- Demo build / serve: `make demo-build` / `make demo` (site in `demo/dist`)
- E2E: `export DEMO_PORT=<port>; make e2e` (`BASE_URL=... npm run e2e` in `demo/` targets a live site)
- Screenshot: `make screenshot` (writes `docs/assets/demo.png`)
- Profile: `python scripts/profile_engine.py [--profile]`
- Notices: `python scripts/third_party_notices.py > THIRD_PARTY_NOTICES.md`

## Layout
- `src/smokeroom/`: model.py (exact step), analysis.py (fit + metrics), validate.py (schema 1),
  realdata.py (Tellus ingest), stats.py (bootstrap), report.py, cli.py
- `demo/`: Vite + TypeScript + Chart.js site; `demo/public/data/` is generated, never edited
- `fixtures/`: synthetic analytic fixtures plus `real/` (derived from Tellus, checksummed)

## Conventions
- No fake data in product, demo or README. Demo uses real data only; modelled lines are labelled simulated.
- Every data source: licence + SHA-256 in `data/MANIFEST.json` and `docs/data-sources.md`.
- No safety thresholds, stay-or-leave advice, or exposure prescriptions.
- Pinned dependencies; actions pinned to full SHAs.
- Conventional Commits (feat/fix/docs/test/chore/ci/build); no secrets.
