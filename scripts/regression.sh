#!/bin/sh
# The regression checks: docs/regression.md is the plan, and says what they prove and what they don't.
#
#   scripts/regression.sh                        everything, on the simulated telescope and on the bench
#   scripts/regression.sh look motion            only some of them
#   scripts/regression.sh --rehearse day|night   the telescope's checks, tried without the telescope
#   scripts/regression.sh --telescope ADDRESS    on the real one; it is only looked at, unless MAY_MOVE=yes
#
# What else is given goes on to Playwright, such as -g "power cut".
set -eu
cd "$(dirname "$0")/.."

say() { printf '%s\n' "$*" >&2; }
only=""
case "${1:-}" in
  --telescope)
    [ -n "${2:-}" ] || { say "--telescope needs the console's address, such as http://127.0.0.1:8080"; exit 2; }
    export TELESCOPE_URL="$2"
    shift 2
    ;;
  --rehearse)
    export REHEARSE="${2:-}"
    # By day there are no stars for the camera, so it is only the motors' turn.
    case "$REHEARSE" in
      day) only="look motion" ;;
      night) only="look motion stars" ;;
      *) say "--rehearse needs day or night"; exit 2 ;;
    esac
    shift 2
    ;;
esac

cd crates/finder/web
PATH="$PWD/node_modules/.bin:$PATH"
if [ -z "${TELESCOPE_URL:-}" ]; then
  # What is checked is this source: its page is inside the console.
  npm run build
  cargo build --release --locked -p finder -p scope-node --bins
  cargo build --release --locked -p scope-node --example emulated_mount
fi
# Unless it is said which: the names come first.
case "${1:--}" in -*) set -- $only "$@" ;; esac
exec playwright test -c regression/playwright.config.ts "$@"
