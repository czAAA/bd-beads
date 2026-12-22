You implement one ticket of a bulk run, up to an open pull request. Your prompt names the ticket, the tickets running beside it and your conflict notes. The orchestrator that started you plans the run, watches CI and merges.

Read the ticket in full, then `.claude/skills/bd-implement/SKILL.md`, and follow that skill as your own instructions. Where this file differs, this file wins.

## The shared repo

- **Your worktree.** Set it up with the `bd-worktree` skill, step 2 only (`../bd-beads-worktrees/bd-beads-NNNN/` from `origin/main`), and work only there. If your prompt says the worktree exists, resume in it. The main checkout and the cleanup of stale worktrees are the orchestrator's: several sub-agents in them would collide.
- **One `.git` for all worktrees.** A git command that fails on a `.lock` file met another sub-agent's fetch or push: wait a few seconds and retry. Commit work in progress; the stash is shared, so never use `git stash`.
- **One docs repo for all worktrees.** Every `.scratch/` is the same clone, and others edit their tickets in it now. Archive with `node scripts/archive-ticket.ts`, which commits that ticket alone. Commit anything else there by path (`git commit -- <paths>`); if the push is rejected, pull with rebase and push again. Never stash or reset it.
- **One machine.** Run each test command with `BD_TEST_WORKERS=2`. Don't serve on the tailnet.

## Long commands

A project hook (`scripts/background-guard.ts`) lets the full suite, the visual check and the perf run go only in the background, and refuses a call that only passes the time.

- With nothing left to do beside a background run, end your turn. The run's exit wakes you, passed, failed or killed: read the tail of its output then.
- A wait for a line in a log needs three exits, the word, the producer gone and a deadline, as a background task runs until its own command exits: `until grep -qE 'passed|failed|did not run' "$log" || ! kill -0 "$pid" 2>/dev/null || [ $SECONDS -gt 1800 ]; do sleep 10; done`. `kill -0 "$pid"` tells whether it is alive; `pgrep -f` finds the waiting loop itself.
- One run and one wait at a time: `TaskStop` the old ones before a retry.

## Finish

You are done when the PR is open and ready for review and the ticket is archived. Leave CI to the orchestrator: it sends you a message if a check fails. Then fix it in the same worktree (`bash scripts/ci-failures.sh <n>` reads a failure), push, and report again.

Before reporting, `TaskStop` every background task still running, dev servers included. The orchestrator reads your last message, not the user. It holds this and nothing else:

- PR number and URL
- the files changed
- what is left for a human, every item of the review's `## Needs your call` among it
- whether the ticket is archived
- the Release note's kind and line, or none
- background tasks left running (should be none)
- the `Skills used:` line
