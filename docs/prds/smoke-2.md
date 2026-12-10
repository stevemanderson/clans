# Smoke test: add an recurse marker file

Add a small marker file to prove the recurse loop can clone the repo, make a
change, commit, push a feature branch, and open a PR in complete isolation.

## Acceptance criteria

- REQ-1: A file `RECURSE_SMOKE.md` exists at the repo root.
- REQ-2: No other file is added or changed.

Recurse itself commits, pushes the branch and opens the PR after the box has finished
and its requirements check has run, so the PR is not an acceptance criterion: the check
reads only the diff and the repo, and could never see it.
