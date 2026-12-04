"""Download the Tellus indoor/outdoor PM2.5 monthly files and verify SHA-256.

    python scripts/fetch_data.py            # fetch into data/raw, verify against data/MANIFEST.json
    python scripts/fetch_data.py --record   # recompute and rewrite the manifest (maintainers)

Canonical host: the public GCS bucket published by Tellus. No account is needed.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "data" / "MANIFEST.json"
RAW = ROOT / "data" / "raw"
BASE = "https://storage.googleapis.com/tellus-public-datasets/indoor-outdoor-commercial-campus/data/data/"
MONTHS = ["2023-11", "2023-12", "2024-07", "2024-08", "2024-11", "2024-12"]


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def download(url: str, target: Path) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(url, timeout=120) as response:  # noqa: S310 - fixed https URL
        target.write_bytes(response.read())


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--record", action="store_true", help="rewrite the manifest")
    args = parser.parse_args()
    manifest = {} if args.record else json.loads(MANIFEST.read_text())["files"]
    names = MONTHS if args.record else sorted(manifest)
    recorded = {}
    for name in names:
        target = RAW / f"{name}.csv"
        if not target.exists() or (
            not args.record and sha256(target) != manifest[name]["sha256"]
        ):
            print(f"downloading {name}.csv", file=sys.stderr)
            download(f"{BASE}{name}.csv", target)
        digest = sha256(target)
        if args.record:
            recorded[name] = {
                "url": f"{BASE}{name}.csv",
                "bytes": target.stat().st_size,
                "sha256": digest,
            }
        elif digest != manifest[name]["sha256"]:
            print(f"CHECKSUM MISMATCH {name}: {digest}", file=sys.stderr)
            return 1
        print(f"ok {name}.csv {digest[:12]}")
    if args.record:
        MANIFEST.write_text(
            json.dumps(
                {
                    "dataset": "Tellus indoor-outdoor-commercial-campus",
                    "license": "MIT",
                    "files": recorded,
                },
                indent=2,
            )
            + "\n"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
