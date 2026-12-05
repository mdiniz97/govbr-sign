#!/usr/bin/env bash
# Stages the current version on npm. A maintainer then approves it on
# npmjs.com ("Staged Packages") or with `npm stage approve <id>` (needs 2FA).
set -euo pipefail

name=$(node -p "require('./package.json').name")
version=$(node -p "require('./package.json').version")

if npm view "$name@$version" version >/dev/null 2>&1; then
  echo "$name@$version is already published, skipping"
  exit 0
fi

pnpm build
npm stage publish --provenance --access public
pnpm changeset tag
