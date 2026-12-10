#!/usr/bin/env bash
# Release: bump the version in package.json, commit it, then build and push the web and relay
# images, both tagged with that version.
#
#   scripts/release.sh <version> <name>     e.g.  scripts/release.sh 0.1.0 "the shop"
#
# Run from anywhere in the repo, on a clean main. It does not push git and does not touch arbres:
# push main yourself, then set `local version` in arbres' jsonnet/applications/clans/app.jsonnet,
# run `task build-app name=clans`, commit and sync.
# Re-running with the version already in package.json skips the bump and only builds and pushes,
# so a failed push can be retried.
set -euo pipefail

REGISTRY=registry.arbres.home/clans

if [ $# -ne 2 ]; then
  echo "usage: $0 <version> <name>   e.g. $0 0.1.0 \"the shop\"" >&2
  exit 2
fi
V=$1
NAME=$2
if ! [[ $V =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "version must be X.Y.Z, got '$V'" >&2
  exit 2
fi

cd "$(git rev-parse --show-toplevel)"

BRANCH=$(git rev-parse --abbrev-ref HEAD)
if [ "$BRANCH" != main ]; then
  echo "on '$BRANCH'; releases are made from main" >&2
  exit 1
fi
if [ -n "$(git status --porcelain)" ]; then
  echo "the working tree is not clean; commit or stash first" >&2
  git status --short >&2
  exit 1
fi

current() { sed -n 's/^  "version": "\(.*\)",$/\1/p' package.json; }
CUR=$(current)

if [ "$CUR" = "$V" ]; then
  echo "package.json is already $V; skipping the bump and the commit"
else
  echo "bumping $CUR -> $V"
  sed -i "s/^  \"version\": \".*\",$/  \"version\": \"$V\",/" package.json
  # the lockfile has the version twice: at the top, and in the root package entry ("")
  sed -i -e "0,/^  \"version\": \".*\",$/s//  \"version\": \"$V\",/" \
         -e "/^    \"\": {$/,/^    },\?$/ s/^      \"version\": \".*\",$/      \"version\": \"$V\",/" \
         package-lock.json

  if [ "$(current)" != "$V" ] || [ "$(grep -c "\"version\": \"$V\"" package-lock.json)" -ne 2 ]; then
    echo "the version bump did not land where expected; restoring the files" >&2
    git checkout -- package.json package-lock.json
    exit 1
  fi

  git add package.json package-lock.json
  git commit -m "Release $V: $NAME"
fi

echo "building and pushing $REGISTRY/web:$V"
docker build -f Dockerfile.web -t "$REGISTRY/web:$V" .
docker push "$REGISTRY/web:$V"

echo "building and pushing $REGISTRY/relay:$V"
docker build -f Dockerfile.relay -t "$REGISTRY/relay:$V" .
docker push "$REGISTRY/relay:$V"

echo
echo "released $V: web and relay images pushed. Next: git push main, set local version = '$V' in arbres, build-app, sync."
