#!/usr/bin/env bash
# Everything CI checks on a pull request that can run here (docs/testing.md, Running them), cheapest first: a line per
# step that passes, and only the failures of one that doesn't. The visual check starts once the rest is green; what
# fails in it runs again alone, and what still fails runs on `origin/main`, so only this branch's own failures count.
set -uo pipefail
root=$(git rev-parse --show-toplevel)
cd "$root"
logs="$root/node_modules/.cache/pr-ready"
mkdir -p "$logs"
failed=0

# Usage: step <name> <lines shown on failure> <command...>
step() {
  local name=$1 lines=$2 log="$logs/$1.log"
  shift 2
  if "$@" >"$log" 2>&1; then
    echo "ok   $name$(grep -oE '^skip .*' "$log" | head -1 | sed 's/^/: /')"
  else
    failed=1
    echo "FAIL $name ($log)"
    grep -vE 'ResizeObserver loop|Not implemented|ExperimentalWarning|trace-warnings|^\s*$' "$log" | tail -n "$lines" | cut -c1-240
  fi
}

has_main() {
  git fetch -q origin main && git merge-base --is-ancestor origin/main HEAD && return
  echo "origin/main has commits this branch lacks: merge it in"
  return 1
}
committed() {
  [ -z "$(git status --porcelain)" ] && return
  echo "not committed, so CI won't have it:"
  git status --short
  return 1
}

step main 3 has_main
step committed 10 committed
step notes 10 node scripts/notes-guard.ts origin/main
step check 60 npm run --silent check
[ "$failed" = 0 ] || exit 1
step unit 60 env BD_FULL_VISUAL=0 npm run --silent test:full
[ "$failed" = 0 ] || exit 1

grep -q '^skip full suite' "$logs/unit.log" && { echo "skip visual: this machine leaves it to CI"; exit 0; }

# The failed tests of a run's closing summary, as file:line.
failures() { grep -aoE '^ {4}(\[[^]]+\] › )?e2e/visual/[^ ]+\.spec\.ts:[0-9]+' "$1" | grep -oE 'e2e/.*' | sort -u; }
visual() { bash scripts/visual.sh --reporter=line "$@"; }

visual >"$logs/visual.log" 2>&1
code=$?
[ "$code" = 0 ] && { echo "ok   visual"; exit 0; }
first=$(failures "$logs/visual.log")
# Docker stopped, or the build failed: nothing was drawn.
[ -n "$first" ] || { echo "FAIL visual, it did not run ($logs/visual.log)"; tail -n 15 "$logs/visual.log" | cut -c1-240; exit 1; }

# shellcheck disable=SC2086
visual --workers=1 $first >"$logs/visual-again.log" 2>&1 && { echo "ok   visual ($(echo "$first" | wc -l | tr -d ' ') passed only when run again alone)"; exit 0; }
again=$(failures "$logs/visual-again.log")
[ -n "$again" ] || { echo "FAIL visual, the second run did not finish ($logs/visual-again.log)"; exit 1; }

main=$(mktemp -d "$(dirname "$root")/pr-ready-main.XXXXXX")
trap 'git worktree remove --force "$main" >/dev/null 2>&1' EXIT
git worktree add -q --detach "$main" origin/main
mkdir -p "$main/node_modules"
# A spec this branch changes has other lines on main, so its failures are the branch's.
unchanged=$(for test in $again; do git diff --quiet origin/main HEAD -- "${test%:*}" && echo "$test"; done)
onMain=""
if [ -n "$unchanged" ]; then
  # shellcheck disable=SC2086
  (cd "$main" && visual --workers=1 --repeat-each=2 $unchanged) >"$logs/visual-main.log" 2>&1
  onMain=$(failures "$logs/visual-main.log")
fi
own=$(comm -23 <(echo "$again") <(echo "$onMain"))
[ -z "$onMain" ] || echo "note visual, red on main too: $(echo "$onMain" | sed 's|e2e/visual/||' | paste -sd' ' -)"
[ -n "$own" ] || { echo "ok   visual"; exit 0; }
echo "FAIL visual ($logs/visual-again.log)"
echo "$own"
exit 1
