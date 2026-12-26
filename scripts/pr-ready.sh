#!/usr/bin/env bash
# The quick checks before a pull request (docs/testing.md, Running them): a line per step that passes, and only the
# failures of one that doesn't. The full unit suite and the visual check are CI's; `--full` runs them here too, cheapest
# first. What fails in the visual check then runs again alone, and what still fails runs on `origin/main`, so only this
# branch's own failures count.
set -uo pipefail
case "$*" in '') full=0 ;; --full) full=1 ;; *) echo "usage: npm run pr:ready [-- --full]" >&2; exit 2 ;; esac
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
  git fetch -q origin main || { echo "could not fetch origin/main"; return 1; }
  git merge-base --is-ancestor origin/main HEAD && return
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
[ "$full" = 1 ] || { echo "ready: the full unit suite and the visual check are CI's (-- --full runs them here)"; exit 0; }
# CI runs the browser component tests, so a missing Chromium fails here rather than skip them.
step unit 60 env BD_FULL_VISUAL=0 BD_BROWSER_TESTS="${BD_BROWSER_TESTS:-1}" npm run --silent test:full
[ "$failed" = 0 ] || exit 1

grep -q '^skip full suite' "$logs/unit.log" && { echo "skip visual: this machine leaves it to CI"; exit 0; }

[ "${BD_FULL_VISUAL:-}" = 0 ] && { echo "skip visual: BD_FULL_VISUAL=0"; exit 0; }

# The failed tests of a run's closing summary, by place and title: tests made in a loop share their line.
failures() { grep -aE '^ {4}e2e/visual/[^ ]+\.spec\.ts:[0-9]+' "$1" | sed -E 's/^ +//; s/[ ─]+$//' | sort -u; }
# Where they are, as file:line, which is how Playwright takes them.
places() { grep -oE '^e2e/[^ ]+\.spec\.ts:[0-9]+' <<<"$1" | sort -u; }
visual() { bash scripts/visual.sh --reporter=line "$@"; }

# This many failures at once are the machine's or the whole app's, not a list to run again one by one.
many=25
visual --max-failures="$many" >"$logs/visual.log" 2>&1
code=$?
[ "$code" = 0 ] && { echo "ok   visual"; exit 0; }
first=$(failures "$logs/visual.log")
# Docker stopped, or the build failed: nothing was drawn.
[ -n "$first" ] || { echo "FAIL visual, it did not run ($logs/visual.log)"; tail -n 15 "$logs/visual.log" | cut -c1-240; exit 1; }

if [ "$(echo "$first" | wc -l)" -ge "$many" ]; then
  echo "FAIL visual, stopped at $many failures ($logs/visual.log)"
  grep -aoE '(Test timeout of|Error: ).*' "$logs/visual.log" | sed -E 's/[0-9]+/N/g' | cut -c1-120 | sort | uniq -c | sort -rn | head -5
  echo "Mostly timeouts: this machine is overloaded, so leave the check to CI. Mostly screenshots: the change reaches every screen."
  exit 1
fi

# shellcheck disable=SC2046
visual --workers=1 $(places "$first") >"$logs/visual-again.log" 2>&1 && { echo "ok   visual ($(echo "$first" | wc -l | tr -d ' ') passed only when run again alone)"; exit 0; }
again=$(failures "$logs/visual-again.log")
[ -n "$again" ] || { echo "FAIL visual, the second run did not finish ($logs/visual-again.log)"; exit 1; }

main_tree=$(mktemp -d "$(dirname "$root")/pr-ready-main.XXXXXX")
trap 'git worktree remove --force "$main_tree" >/dev/null 2>&1 || rmdir "$main_tree" 2>/dev/null' EXIT
# A spec this branch changes has other lines on main, so its failures are the branch's.
unchanged=$(for test in $(places "$again"); do git diff --quiet origin/main HEAD -- "${test%:*}" && echo "$test"; done)
on_main() {
  git worktree add -q --detach "$main_tree" origin/main && cd "$main_tree" && mkdir -p node_modules || return
  # shellcheck disable=SC2086
  visual --workers=1 --repeat-each=2 $unchanged
}
onMain=""
if [ -n "$unchanged" ] && ! (on_main) >"$logs/visual-main.log" 2>&1; then
  onMain=$(failures "$logs/visual-main.log")
  # It failed and names no test: main was never drawn, so nothing says whose failures these are.
  if [ -z "$onMain" ]; then
    echo "FAIL visual, could not compare with origin/main ($logs/visual-main.log), so these may be red there too:"
    echo "$again"
    echo "why main did not run:"
    tail -n 15 "$logs/visual-main.log" | cut -c1-240
    exit 1
  fi
fi
own=$(comm -23 <(echo "$again") <(echo "$onMain"))
[ -z "$onMain" ] || echo "note visual, red on main too: $(places "$onMain" | sed 's|e2e/visual/||' | paste -sd' ' -)"
[ -n "$own" ] || { echo "ok   visual"; exit 0; }
echo "FAIL visual ($logs/visual-again.log)"
echo "$own"
exit 1
