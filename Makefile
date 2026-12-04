PY ?= .venv/bin/python
.PHONY: install fetch-data lint test build demo-data demo-build demo e2e screenshot

install:
	python3 -m venv .venv && .venv/bin/pip install -e ".[dev]"
	cd demo && npm ci

fetch-data:
	$(PY) scripts/fetch_data.py

lint:
	.venv/bin/ruff check src tests scripts && .venv/bin/ruff format --check src tests scripts

test:
	.venv/bin/pytest --cov=smokeroom --cov-report=term-missing

build:
	.venv/bin/pip wheel --no-deps -w dist .

demo-data: fetch-data
	$(PY) scripts/build_demo_data.py

demo-build: demo-data
	cd demo && npm run build

demo: demo-build
	cd demo && npm run preview

e2e:
	cd demo && npm run e2e -- --trace off

screenshot:
	cd demo && npm run screenshot
