# Contributing

Issues and pull requests are welcome on this repository.

- Run `ruff check src tests scripts` and `pytest` from a virtual environment
  created with the README install.
- New real data need a recorded source, licence, and SHA-256 (see `docs/data-sources.md`); trials in the demo must be real.
- Do not add credentials, access tokens, or personal contact details.
- A modeled concentration must stay a comparison result, not a safety rating.

## Releases

Bump the version in `pyproject.toml`, add the matching `CHANGELOG.md` entry and merge to `main`. The repository owner then pushes the tag `vX.Y.Z`. `.github/workflows/release.yml` runs on that tag: it runs the tests, builds the wheel and the demo site archive, checks the tag against `pyproject.toml`, and creates the GitHub release with the changelog entry as notes.
