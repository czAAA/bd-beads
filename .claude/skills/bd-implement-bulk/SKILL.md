---
name: bd-implement-bulk
description: "Implement several tickets in one run: a comma list or range of ticket numbers (0692-0695, 0693,0696). Plans first to avoid conflicts, runs each ticket through bd-implement in its own worktree and sub-agent, in parallel where tickets are independent and in sequence where one blocks another, then merges the pull requests one by one, resolving conflicts with bd-conflicts. Also reached as `/bd-implement -bulk <tickets>`."
disable-model-invocation: true
---

Implement a batch of tickets end to end: plan, run, merge. You are the **orchestrator**: you never implement a ticket yourself. Each ticket is implemented by a sub-agent following `bd-implement`, in its own worktree, and you merge the pull requests in the order the plan fixes. Every rule of `CLAUDE.md` (Implementing tickets) holds for each ticket. Don't ask between steps; the exceptions are named below.

Flags: `-plan` prints the plan (step 2) and stops. `-max N` caps the sub-agents running at once (default 3); how many of those run side by side follows from the usage left (step 3.1). `-models <items>` picks the model each ticket's sub-agent runs on, and its effort if given: every following word that holds a `=` is one item, `<tickets>=<model>[/<effort>]`, with tickets a number, a range, a comma list of those, or `*` for every ticket no other item names; model one of `sonnet`, `opus`, `haiku`, `fable`; effort one of `low`, `medium`, `high`, `xhigh`, `max`. So `-models 1216,1218-1219=opus *=sonnet/medium` runs three tickets on opus and the rest on sonnet at medium effort. A ticket no item names, and every ticket when the flag is absent, runs on the session's own model and effort. The orchestrator itself always runs on the session's model: start the session on a cheap one, since it only plans, watches CI and merges.

## 1. Read the batch

0. `git fetch origin main && git pull --ff-only origin main` in the main checkout, once; the sub-agents won't touch it. Then `bash scripts/worktree-prune.sh`, once (skill `bd-worktree`, step 1): the stale worktrees go before the run adds its own.
1. Parse the argument into ticket numbers: comma-separated items, each a number or a range `A-B` (inclusive). Pad every number to four digits. `0692-0695,0698` is four plus one.
2. `git -C ../bd-beads-docs pull` first, then find each ticket: `.scratch/NNNN-*.md`. A number with no file there is looked up in `.scratch/.archive/` (by `ls`) and `docs/specs/`: an archived ticket or a spec is dropped from the batch and named in the plan. A number nobody holds is dropped the same way.
3. Read each ticket in full. Record its `**Blocked by:**` numbers and its `**Status:**`.
   - `ready-for-agent` runs.
   - `done`, `wontfix` are dropped.
   - Anything else (`needs-triage`, `needs-info`, `ready-for-human`): runs only if the owner says so (the planning question, 1.5).
4. A ticket that already has a worktree (`git worktree list | grep bd-beads-NNNN`) or an open PR (`gh pr list --json number,title,headRefName --jq '.[] | select(.title | test("\\[NNNN\\]"))'`) is **not re-implemented**: an open PR goes straight into the merge queue (step 4); a worktree with unpushed work gets a sub-agent that resumes there (brief it with what `git status` and `git log origin/main..HEAD` show) instead of a fresh one.
5. **The planning question**: one question before the plan, holding everything the run needs from the owner; this is one of the two questions the skill asks. It asks whether to run each ticket 1.3 holds back; with nothing to ask, ask nothing. Release note kinds are never asked about: each sub-agent picks its own.

## 2. Plan the run, before starting anything

The point of the plan is to avoid merge conflicts between tickets that are open at the same time, and to find the dependencies the tickets don't declare.

1. **Declared edges.** `Blocked by` inside the batch is an edge: the blocked ticket starts only after the blocker's PR is merged. A blocker outside the batch that is open in `.scratch/` (not archived) means the ticket can't start: drop it and say which blocker holds it. An archived blocker is satisfied.
2. **Footprints.** For each ticket, predict the files it will touch: grep the codebase for the names in the ticket (components, modules, catalogs, glossary terms, test files, `src/styles/`, `docs/glossary/`, `CONTEXT.md`, design-system cards). Note the files it will create, and the shared registries it must register in (an index, a catalog list, a glossary README). Keep each footprint to the files you are fairly sure of; a guess is marked as one.
   - **Areas.** Strings and approved copy are sorted by area (ticket 1135; `CODING_STANDARDS.md` names the twelve), and the footprint names the areas, not the files one by one. A string's area is the file of `src/i18n/translations/` that holds the group it joins: grep for the group or a key beside it (`grep -ln 'coverPageLabel' src/i18n/translations/`) rather than going by the screen's name, since the Export panel's switches, for one, are in `frame`. A new top-level group goes in the area of the screen it belongs to. Approved copy goes in the same area's `docs/design/system/copy/<area>.md`, whose first paragraph names its groups. One area is one unit: `src/i18n/translations/<area>.ts`, `src/i18n/<locale>/<area>.ts` in all seven languages and `docs/design/system/copy/<area>.md`; write it `area: <name>` with what the ticket adds there (strings, copy). An area you are not sure of is a guess like any other (`area: print?`) and counts the same in step 3. A ticket that adds an area also edits `src/i18n/translations.ts` and every language's index (`src/i18n/<locale>.ts`): write `area: new`, and it counts as on every area.
3. **Overlap matrix.** For each pair of tickets without a declared edge, compare footprints; an open PR outside the batch (`gh pr list --json number,title,files`) counts as a ticket already running, its areas read off its files the same way (any of an area's files puts it on that area), so an open PR on an area holds back a batch ticket on that area. A PR that edits a language's index (`src/i18n/<locale>.ts`) but adds no area was written before the split: count it on the areas of the keys its diff changes there (`gh pr diff <n>`, then the grep above), not on every area:
   - **Disjoint**: run in parallel. Two tickets whose strings and copy fall in different areas are disjoint for those files: two areas share none.
   - **Shared registry only** (both append to the same real append-only list or index, such as a catalog list or a glossary README, nothing else in common): run in parallel, and tell both sub-agents the exact file and the rule "append your entry at the end of the existing list, keep its order, don't reformat or reorder anything else in that file". Conflicts there are small and `bd-conflicts` handles them. Strings and approved copy are never in this class (same area, below), and Release notes need no rule: each ticket's is a file of its own.
   - **Same module or same functions**: run in sequence, as if the second were blocked by the first. Order: the one with the wider footprint first (its merge is the one others must absorb), then by ticket number.
   - **Same area**: two tickets on one area (its strings in any language, or its approved copy) count as same module, whatever else they share or don't: in sequence, the wider one first. Appending both at an area file's end puts the two diffs side by side, which is the conflict. The reason names the area (`same area: account`), and any other shared files beside it.
   - **Wide refactor** (a rename or move whose footprint spans the codebase): it runs alone, before everything that overlaps it, and nothing starts while it is open except tickets disjoint from it.
4. **Waves and merge order.** From the edges, build waves: wave 1 is every ticket with no unmet edge, wave 2 those released by wave 1's merges, and so on. Inside a wave, up to `-max` tickets run at once; the rest start as slots free up. The **merge order** is the planned order inside a wave (wide first, then by number), but a PR that is ready earlier merges earlier if it is in the same wave and has no edge to a later one: readiness wins, the plan only breaks ties.
5. **Per-ticket conflict notes.** For every pair that will be open at the same time and shares a file, write one line each sub-agent gets: which file, what the other ticket adds there, and how to keep the diff narrow (new file instead of editing a shared one where the standards allow, append to an append-only list rather than insert, a new string key beside the keys it belongs with rather than at a file's end, no drive-by refactors or renames in shared files, no reformatting).

Read how many sub-agents may run side by side (step 3.1) and say it over the plan: `N side by side, M% of the 5-hour window left`. Print the plan as a table: ticket, title, wave, model (from `-models`: `opus`, `sonnet/medium`, or `session` when nothing names the ticket; an item that names a model or effort not in the flag's lists, or a ticket not in the batch, is said under the table and left out), areas (each predicted `area: <name>` with what the ticket adds there), runs after (edges and sequencing decisions, with the reason; a decision an area caused names it), predicted shared files, merge order. Then the dropped tickets with reasons. With `-plan`, stop here. Otherwise go on without asking.

## 3. Run the tickets

Launch each runnable ticket as a **sub-agent** (`general-purpose`, run in the background), one per ticket, as many at a time as step 3.1 gives. A ticket that `-models` names is launched with the Agent call's `model` set to its model and, if the item gives one, `effort` set to its effort; any other ticket is launched with neither, so it runs as the session does. The same holds for a sub-agent that resumes a ticket's worktree (1.4).

What every sub-agent needs is in `implementer-brief.md`, next to this file; the sub-agent reads it itself, so don't repeat or reword any of it. The prompt you write holds only:

1. "Read `<absolute path of implementer-brief.md>` and follow it. Your ticket: `<absolute path of the ticket>`."
2. The batch context: "Ticket NNNN of a bulk run; tickets X, Y are being implemented at the same time in other worktrees. Don't touch their areas." For a resumed worktree, what `git status` and `git log origin/main..HEAD` show there.
3. The ticket's conflict notes from step 2.5, verbatim.
4. What the batch's merged tickets left that this one builds on, in a few lines, if anything: names, files and decisions the ticket itself doesn't tell.

Launch the first wave in one turn, as far as 3.1 allows. Then wait: a finished sub-agent wakes you; don't poll. A sub-agent reports when its PR is open, before CI is done. On each report, record it, start that PR's CI watch (step 4), then start the next runnable ticket (a slot freed, or a ticket whose edges are all merged). A notice that a sub-agent "is waiting on its own background work" is not a report: end the turn. A sub-agent that reports a failure it could not fix (tests it couldn't make pass, a ticket that turned out to need a human decision) is listed under the final report's "needs a human"; its PR stays open, is not merged, and the tickets it blocks don't start.

### 3.1 How many side by side

Read what is left of the plan's 5-hour usage window for the plan, and again whenever a slot frees up:

`jq -r 'if now - .at > 900 then "none" else 100 - .five_hour.used_percentage end' ~/.claude/usage-snapshot.json 2>/dev/null || echo none`

| Left | Sub-agents at once |
|---|---|
| 75% or more | `-max` |
| 50% up to 75% | 2, or `-max` if lower |
| under 50%, or `none` | 1 |

One ticket takes about 25 points of the window. The number only sets how many run side by side: one ticket always runs, whatever is left, and a running sub-agent is never stopped for usage. When the number changes, say so in Progress. A conflict sub-agent (step 4.4) and one fixing a failed check (4.1) start at once and count as running, so no new ticket starts until the count is back under the number.

The Claude Code status line writes that file, from the JSON it gets on stdin: `jq -c --argjson at "$(date +%s)" '{at: $at, five_hour: .rate_limits.five_hour, seven_day: .rate_limits.seven_day}'`. On `none`, say once in Progress that there is no fresh reading, so tickets run 1 by 1.

## 4. Merge one by one

Merge each PR as it becomes ready, never two at once, in the merge order of step 2.4. A **release PR** (title `release: X.Y.Z`, `docs/agents/pull-requests.md`, The release PR) is never one of them: only the owner merges it. Don't merge it, merge `main` into it, rebase it or run its release command; leave it as it is and name it in the final report ("release PR #n, left for the owner"). For a PR:

1. **Watch its CI.** As soon as the PR is open, run `gh pr checks <n> --watch --fail-fast` with `run_in_background: true`, one watch per PR; its exit wakes you. "No checks reported" right after a push means CI hasn't registered yet: start it again as `sleep 30; gh pr checks ...`. A PR of only `.md` files never gets checks: skip the watch and go on to 4.2. On a failure, `SendMessage` the ticket's sub-agent: the PR, the failing check, "fix it, push and report again"; then watch again. If it can't be reached, start a fresh one on the ticket's worktree, as in 1.4. A failure it reports it can't fix goes under "needs a human".
2. **Check it.** `gh pr view <n> --json state,isDraft,mergeable,mergeStateStatus,title,files` and `gh pr checks <n>`. The title must be `type:[NNNN] Description`; a draft or a failing check is not ready.
3. **Bring main in, if main moved.** If any merge happened in this run since the branch last synced with `origin/main` (or `mergeStateStatus` is `BEHIND` or `DIRTY`), merge `origin/main` into the branch in its worktree (`git -C ../bd-beads-worktrees/bd-beads-NNNN fetch origin main && git -C ... merge origin/main`), push, and watch CI again (4.1). Merge, never rebase: no force-push. This is what keeps "one by one" safe: the PR's CI runs on the main it will land on.
4. **Conflicts.** If the merge in 4.3 conflicts, or `mergeable` is `CONFLICTING`: run `bd-conflicts` for that worktree: yourself if only `.md` files conflict (its fast path), otherwise in a sub-agent (`general-purpose`, on the model and effort `-models` gives that ticket) briefed with the worktree path, the ticket, the PR number, the merged ticket(s) that caused the conflict with their PR numbers, and the instruction to invoke the `bd-conflicts` skill from inside that worktree and report the dropped-or-reshaped hunk list. Wait for it, then watch CI, then go on. If it reports it could not resolve without losing functionality: leave the PR open, list it under "needs a human", and go on to the next PR.
5. **Merge.** `gh pr merge <n> --squash` (the repo's method; it keeps the title as the commit subject). Then `git -C <main checkout> pull --ff-only origin main` so local `main` is current for the next worktree. A PR whose required checks never start (it changes only `.md` files, so CI skips it) needs `--admin`: this is the second question the skill asks. Ask, once per such PR; while waiting, keep running and merging the others.
6. **Remove its worktree.** Right after the merge, `bash scripts/worktree-prune.sh` (skill `bd-worktree`, step 1), without asking: it removes the merged PR's worktree and local branch, and any other stale one. The remote branch stays. A worktree it keeps is named with the reason: never remove that one by hand; note it for the final report.
7. After the merge, release the tickets it blocked (step 3).

Keep a running `## Progress` note in your own messages whenever something lands (wave started, PR merged, conflict resolved), one line each, so the user can follow from another device.

## 5. Finish

The run is over when every ticket in the batch is merged, dropped or waiting on a human. Before the final message, sweep for wait loops the sub-agents left behind: `pgrep -fl 'until grep'`. Stop every one whose command names this run's scratchpad or a `bd-beads-worktrees/bd-beads-NNNN` of this batch (`pkill -f '<that path>'`), and leave any other one alone. Name what you stopped in the final message.

Final message:

- A table: ticket, PR, result (merged / open, needs a human / dropped), one line of why for anything not merged.
- Usage: the 5-hour percentage at the start and at the end, and the points a ticket took, with the model and effort it ran on.
- Right after the table, one line per Release note: `Release note: <New|Changed|Fixed>, #<pr>, <line>`.
- Conflicts met and how each was resolved (the dropped-or-reshaped lists from `bd-conflicts`).
- An open release PR, if there is one (`gh pr list --json number,title --jq '.[] | select(.title | startswith("release: "))'`): its number, skipped and left for the owner to merge.
- What is left for a human, per ticket, collected from the sub-agents' reports (plus the open PRs, and the worktrees the cleanup kept, each with the reason it gave).
- `Skills used:` listing every skill you and the sub-agents invoked.
