#!/usr/bin/env bash
# Usage: ./release.sh patch|minor|major|again
# Raises the version (again: keeps it), checks the extension, publishes it in the catalogue of
# Mozilla, tags the commit, and makes a GitHub release if there is a remote "origin".
# See "Publier une version" in CONTRIBUTING.md.
set -euo pipefail
cd "$(dirname "$0")"

MANIFEST=src/manifest.json

fail() { echo "$*" >&2; exit 1; }

mode=${1:-}
[[ $# -eq 1 && $mode =~ ^(patch|minor|major|again)$ ]] ||
  fail "Usage: ./release.sh patch|minor|major|again"

[ -z "$(git status --porcelain)" ] ||
  fail "Commit your changes first: the tag must match what is signed."
[ -f .env ] || fail "No .env file: see CONTRIBUTING.md."
set -a; . ./.env; set +a
[ -n "${WEB_EXT_API_KEY:-}" ] && [ -n "${WEB_EXT_API_SECRET:-}" ] || fail "Fill in both keys in .env."

# Mozilla never accepts a version twice, even deleted. Firefox only updates to a higher one.
version=$(jq -er .version "$MANIFEST")
[[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail "Version not valid: $version"
IFS=. read -r major minor patch <<< "$version"
case $mode in
  major) version=$((major + 1)).0.0 ;;
  minor) version=$major.$((minor + 1)).0 ;;
  patch) version=$major.$minor.$((patch + 1)) ;;
esac
last=$(git tag --list 'v[0-9]*' --sort=-v:refname | head -n 1)
highest=$(printf '%s\n' "${last#v}" "$version" | sort -V | tail -n 1)
[ "v$version" != "$last" ] && [ "$highest" = "$version" ] ||
  fail "Version $version must be higher than the last release, ${last#v}."

npm ci
npm run check
# After the checks, so that a failed one changes nothing.
if [ "$mode" != again ]; then
  sed -i -E "s/^(  \"version\": \")[^\"]*/\1$version/" "$MANIFEST"
  git commit -qm "Release $version" "$MANIFEST"
fi
npm run build

# Mozilla asks for the sources of code that is bundled.
mkdir -p web-ext-artifacts
sources=web-ext-artifacts/sources-$version.zip
git archive --output "$sources" HEAD
npx web-ext sign --source-dir dist --channel listed --amo-metadata amo-metadata.json --upload-source-code "$sources" || fail "
Not published, or not yet. If the upload itself succeeded, version $version is used up: get the
.xpi from https://addons.mozilla.org/developers/ once approved, then run: git tag v$version
Otherwise, run ./release.sh again to try the same version."
git tag "v$version"
xpi=$(ls web-ext-artifacts/*-"$version".xpi)
echo "Version $version is signed: $xpi"

if git remote get-url origin > /dev/null 2>&1; then
  { git push -q origin HEAD "v$version" &&
    gh release create "v$version" "$xpi" --verify-tag --generate-notes; } || fail "
Signed, but not on GitHub. To try again: git push origin HEAD v$version &&
gh release create v$version $xpi --verify-tag --generate-notes"
fi
