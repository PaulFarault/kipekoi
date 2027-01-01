#!/usr/bin/env bash
# Usage: npm start [-- --keep]
# Builds the extension and opens it in a Firefox profile of its own, apart from the usual one:
# the session on Intermarché's site stays there, but the extension starts empty each time
# (--keep: as it was left).
set -euo pipefail
cd "$(dirname "$0")/.."

profile=${XDG_CACHE_HOME:-$HOME/.cache}/kipekoi-firefox

[[ $# -eq 0 || ( $# -eq 1 && $1 == --keep ) ]] || { echo "Usage: npm start [-- --keep]" >&2; exit 1; }
if pgrep -f -- "-profile $profile" > /dev/null; then
  echo "It is already open: close that Firefox first." >&2
  exit 1
fi

npm run --silent build
mkdir -p "$profile"
[[ ${1:-} == --keep ]] || rm -rf "$profile"/storage/default/moz-extension+++*
exec npx web-ext run --source-dir dist --firefox-profile "$profile" --keep-profile-changes \
  --no-reload --start-url "https://www.intermarche.com/gestion-de-compte/mes-courses?tab=tickets"
