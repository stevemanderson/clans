# Smoke test: add an recurse marker file

Add a small marker file to prove the recurse loop can clone the repo, make a
change, commit, push a feature branch, and open a PR in complete isolation.

## Acceptance criteria

- REQ-1: A file `RECURSE_SMOKE.md` exists at the repo root.
- REQ-2: A PR is opened from `feature/smoke` into `main` (not merged).
