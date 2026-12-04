"""Regenerate THIRD_PARTY_NOTICES.md from installed package metadata and demo/package-lock.json.

python scripts/third_party_notices.py > THIRD_PARTY_NOTICES.md   (after pip install -e .[dev] and npm ci)
"""

from __future__ import annotations

import json
import re
from importlib import metadata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PY = ["numpy", "scipy", "pytest", "pytest-cov", "ruff"]


def py_license(name: str) -> str:
    meta = metadata.metadata(name)
    expr = meta.get("License-Expression") or meta.get("License") or ""
    if not expr or len(expr) > 60:
        classes = [
            c.split("::")[-1].strip()
            for c in meta.get_all("Classifier", [])
            if c.startswith("License ::")
        ]
        expr = ", ".join(classes) or "see package metadata"
    return re.sub(r"\s+", " ", expr)


def main() -> None:
    print("# Third-party notices\n")
    print(
        "Direct dependencies, versions and licenses read from installed package metadata and `demo/package-lock.json`.\n"
    )
    print("## Python\n\n| Package | Version | License |\n| --- | --- | --- |")
    for name in PY:
        print(f"| {name} | {metadata.version(name)} | {py_license(name)} |")
    pkg = json.loads((ROOT / "demo/package.json").read_text())
    lock = json.loads((ROOT / "demo/package-lock.json").read_text())["packages"]
    print("\n## Demo (npm)\n\n| Package | Version | License |\n| --- | --- | --- |")
    for name in sorted(
        {**pkg.get("dependencies", {}), **pkg.get("devDependencies", {})}
    ):
        entry = lock[f"node_modules/{name}"]
        print(
            f"| {name} | {entry['version']} | {entry.get('license', 'see package')} |"
        )
    print(
        "\n## Data\n\nTellus indoor/outdoor commercial campus dataset, MIT. See `docs/data-sources.md`."
    )


if __name__ == "__main__":
    main()
