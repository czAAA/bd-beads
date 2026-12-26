---
name: bd-implement
description: "Implement a piece of work based on a spec or set of tickets."
disable-model-invocation: true
---

Implement the work described by the user in the spec or tickets.

If the arguments start with `-bulk` (`/bd-implement -bulk 0692-0695`), this is a batch: follow `.claude/skills/bd-implement-bulk/SKILL.md` with the rest of the arguments, and nothing below applies to you directly (it is what each ticket's sub-agent follows).

Start with the `bd-worktree` skill: it removes the stale worktrees and sets up this work's own, where everything below happens.

Read in waves: list the files and searches the next step needs, then make those calls in one turn, each file by the line range you need. Every turn re-reads the whole context, so ten reads in one turn cost a tenth of ten turns.

After the context is compacted, re-read the ticket and `git diff --stat origin/main` before going on.

Use /bd-tdd where possible, at pre-agreed seams.

Run typechecking regularly and single test files regularly. At the end, run the tests related to the change (`CLAUDE.md`, Context hygiene).

Once done, use /bd-review to review the work. Every item of its `## Needs your call` goes, as it stands, into what your final message leaves for a human.

A user-facing change adds one Release note with its kind, by the rules in `docs/agents/pull-requests.md` (Release notes): a `fix` PR's note is Fixed, the bigger kind wins, and you pick the kind yourself, never asking the owner. Never name a Version in the title or the ticket.

Before the first push, and again before pushing any later code change, commit, merge `origin/main` in and run `BD_FULL_TESTS=0 npm run pr:ready` in the background: the fast checks, leaving the full unit suite and the visual check to CI. If the change alters a screen, also run the visual specs that open it (`npm run visual -- <specs>`). Push only when both pass; run it unpiped, as a pipe hides the exit code. A visual failure is a look the work meant to change (remake its references with `npm run visual:update`, CI's own Linux container, read each changed image, and commit them with the change) or a bug to fix (`docs/testing.md`, Visual baselines). Say in the final message that the full suite and visual check were left to CI.

Once the PR is open, you are done: don't watch its CI. No `gh pr checks --watch`, no subscribing to the PR's activity, no scheduled check-ins, no PR comments about CI. The user watches CI and comes back to you if it fails (then read it with `bash scripts/ci-failures.sh <number>`, fix and push). In a bulk run the orchestrator watches it (`bd-implement-bulk`).

Commit your work to the ticket's branch, in its worktree (`bd-worktree`), never on `main`.

Once the PR that completes the ticket is open and ready for review, archive the ticket with one command, never by hand: `node scripts/archive-ticket.ts <number>`, with `--open` and `--left` for what was left out; `--reopen` brings one back (`docs/agents/issue-tracker.md`, Archiving).

End your final message with a `Skills used:` line listing every skill you invoked during the implementation (e.g. `bd-tdd`, `bd-review`), or `none`.

When a PR was opened, put its link on its own line right after the `Skills used:` line. When the PR adds a Release note, the next line is `Release note: <New|Changed|Fixed>, <what the maker can now do or what differs>`, so the owner can ask for another kind before merging. Then the PR needs no mention anywhere above it (no number, no link), unless the prose itself needs to refer to it.
