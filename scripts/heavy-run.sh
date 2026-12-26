#!/usr/bin/env bash
# Runs a command that takes the whole machine (the full unit suite, the visual check), one at a time on this machine
# whatever the worktree (ticket 1524): four at once shared one Docker VM, and a third of their tests timed out. The next
# one waits its turn; a second from the same worktree is refused. The lock is the kernel's, on a file descriptor the
# command inherits, so it goes when the command and all it started are gone, killed or not.
# Usage: bash scripts/heavy-run.sh <command...>; what it starts sees BD_HEAVY_RUN=1 and takes no lock of its own.
set -euo pipefail
root=$(git rev-parse --show-toplevel)
file=${BD_HEAVY_LOCK:-${XDG_CACHE_HOME:-$HOME/.cache}/bd-beads/heavy-run.lock}
mkdir -p "$(dirname "$file")"
exec 9>>"$file"
# Perl, as macOS has no flock command. The lock stays with this shell's descriptor 9 once perl is gone.
take() { perl -MFcntl=:flock -e 'open(my $lock, ">>&=", 9) or die $!; exit(flock($lock, $ARGV[0] eq "wait" ? LOCK_EX : LOCK_EX | LOCK_NB) ? 0 : 1)' "$1"; }

if ! take now; then
  holder=$(cat "$file")
  if [ "${holder%% runs *}" = "$root" ]; then
    echo "heavy run: already running in this worktree: $holder. Wait for it, or stop it, before starting another." >&2
    exit 1
  fi
  echo "heavy run: waiting for its turn: $holder" >&2
  take wait
fi
echo "$root runs $* (pid $$, since $(date +%H:%M))" >"$file"
export BD_HEAVY_RUN=1
exec "$@"
