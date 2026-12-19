---
name: bd-ux-design
description: "UX/UI design work on this Mac: a brief, the real app measured, 3-4 distinct options side by side on a local canvas with live states, a scripted WebKit audit, comment pins the owner drops in Safari, and a sign-off that updates the design system. Use when the user asks to design or redesign something, for a mockup, a prototype, variants or options of a screen or control, or asks \"how should X look\". Takes the screens, languages and themes to draw as arguments, and asks for any that are missing."
argument-hint: "[screens=desktop,ipad,ipad-portrait,phone] [langs=en,ru,…] [themes=light,dark,contrast] <what to design>"
---

Design happens on this Mac and stays there until sign-off. **Never call Artifact, DesignSync or Claude Docs, never
publish or upload anything** (no claude.ai, no gist, no tunnel), and never tell the owner to use them. The
exceptions, always and with no asking: the design server on the local network and the tailnet (§6), and the app on the
tailnet at the end of sign-off (§8 step 3). Never `funnel`.

The helpers are beside this file; none needs a dependency beyond the repo's Playwright:

| File | What it does |
| --- | --- |
| `init.mjs <dir> "<Title>" a b c` | Scaffolds a topic: `canvas.html`, `shared.css`, `options/<id>.html`, `comments.json`. Never overwrites. |
| `ground.mjs <url> <selector>` | Measures a real part on a dev server: box, type, colors, radius, shadow, each named by its token. |
| `audit.mjs <dir>` | Opens every option at every size, state, theme and language in WebKit at 2× and reports findings as text. |
| `serve.mjs [<dir>] [--open]` | The one local server for every topic: a homepage of them, each canvas, the repo's tokens, fonts and icons, the comments, live reload. |
| `home.mjs`, `home.css` | The homepage at `/`: a titled tile per topic with a live preview, newest first, and a find field. |
| `canvas.js`, `canvas.css`, `option.js` | The canvas page and the helper every option loads. Don't copy them into a topic. |
| `building.md` | How a topic's pages are built: the canvas, the option pages, live states, what the audit checks. |

Paths, once per session:

```bash
S=.claude/skills/bd-ux-design                                              # this checkout's copy of the skill
MAIN=$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")   # the main checkout, also from a worktree
UX=$(dirname "$MAIN")/bd-beads-ux                                           # every design, beside the repo: never in a commit
D=$UX/<topic-slug>                                                           # this design
```

## Rules that hold in every step

**The rules every phase keeps** (storage, edits, tokens and the design system, the owner's standing decisions) live
once, in the worker agent's body: `.claude/agents/bd-ux-worker.md`. Read it at the start of the session; it binds this
session too.

**Who does what.** You lead: you talk to the owner, choose the directions, write the brief, judge the comments and
sign off. The file-heavy work goes to the `bd-ux-worker` agent, one phase per call:

| Phase | Step | Model | Do it yourself instead when |
| --- | --- | --- | --- |
| `ground` | 2 | sonnet | never |
| `build` | 3 | opus | there are fewer than three options |
| `fix` | 5, 7 | sonnet | it is one or two items in one file |
| `design-system` | 8 | sonnet | never |

Working yourself, read `$S/building.md` first. A worker call is `Agent` with `subagent_type: bd-ux-worker`, the
table's `model`, and a prompt of a few lines: the phase, `S` and `D` as absolute paths, and what the phase needs (the
dev server URL, the items to fix, the worktree and ticket). The rest is in `$D/brief.md`: what isn't there the worker
doesn't know. Read its report, not its files.

**Resume or fresh.** Work that follows a worker's own within about five minutes (the audit bounce after a build, a
quick comment round) goes back to that worker with `SendMessage`: its context is still cached. Later, or in a new
session, start a fresh one: the files in `$D` carry the state.

**`$D/brief.md`** is the worker's whole view of this conversation and of memory. You write it in step 1, add the
options in step 3, and keep it current as the owner decides things:

```markdown
# <Title>
scope: desktop, ipad · en, ru · light, dark
## Problem
<two or three lines from step 1>
## Decided
- <each owner decision and memory note bearing on the topic, with its source>
## Ground
- <part>: `<selector>` on <path>, opened by `--do click:<selector>`
## Options
### A · Name
idea: <one line> · cost: <one line> · states: default open hover long
<ASCII layout at the first size>
## Recommendation
<your pick and why>
```

**Memory.** Read the memory index before the brief and open every memory the topic touches; a decision recorded
there, in a ticket or in an ADR is not asked again. It goes into the brief's `## Decided`.

**Low fidelity first.** While the direction is unclear, show ASCII wireframes in chat and build no HTML.

**Pictures.** None of your own design unless a judgement needs eyes. The owner looks in Safari; you trust the text
audit. Pictures you take go in the session's scratchpad or `$D/crops/`.

## 0. Scope: screens, languages, themes

Settle this first. Until all three are known, prepare nothing: no dev server, no wireframe, no files. Draw, ground
and audit only what is in the scope.

**Arguments** (`$ARGUMENTS`) may name them as `screens=… langs=… themes=…` or in plain words, in this message or
earlier in the chat ("desktop only, dark, english", "all themes"). `all` means every value the app supports. A named
dimension is settled: don't ask it. A topic that already has a `canvas.html` keeps its `data-sizes`, `data-langs` and
`data-themes` unless the owner changes them.

**Ask every dimension that isn't named**, all in one `AskUserQuestion`, each `multiSelect: true` (checkboxes). Memory
and habit only decide which options are marked "(Recommended)"; they never answer for the owner.

Read what the app supports from the repo before asking, so the lists don't go stale:

```bash
grep -n -A8 '^### 4.1' DESIGN.md                                  # themes
grep -n '^Devices' docs/design/system/responsive.md               # devices and their sizes
grep -n -A3 -E 'Locale\b|LOCALES' src/domain/locale.ts | head -30   # languages
```

The questions, as the app stands now (follow the repo where it differs; a question holds at most four options, so
group values rather than drop any):

| Question (header) | Options (value) |
| --- | --- |
| Screens | Desktop 1710×907 (`desktop`, recommended) · iPad landscape 1366×1024 (`ipad`, recommended) · iPad portrait 1024×1366 (`ipad-portrait`) · Phone 390×844 (`phone`) |
| Languages | English (`en`, recommended) · Russian (`ru`, recommended) · Ukrainian, Belarusian, Polish (`uk be pl`) · Spanish, Chinese (`es zh`) |
| Themes | Light (`light`, recommended) · Dark (`dark`, recommended) · High contrast (`contrast`) |

Another size (a 24″ screen, say) comes through "Other" as `WxH`.

Then say the scope in one line (`scope: desktop, ipad · en, ru · light, dark`): it is the brief's `scope:` line, and it
sets `data-sizes`, `data-langs` and `data-themes` on the canvas, in that order, the first of each being what opens. Don't add a value outside it; if
the design seems to need one (a long language, say), say so and ask.

## 1. Brief

Restate the problem in two or three lines: who is doing what, what is wrong or missing today, what done looks like.
Then ask only what changes the design: at most three questions, in one `AskUserQuestion`, with an ASCII `preview` per
option where the options are layouts. Skip any question a memory, ticket (`grep -rn <term> .scratch/`) or ADR
(`rg <term> docs/adr/`) already answers, and say in one line what you took from where. No questions is a fine brief.

Then write `$D/brief.md` (the shape is under "Rules"): the scope, the problem, what is decided, and under `## Ground`
every part of the app the design touches or sits beside, by selector.

## 2. Ground in the real app

Before drawing, find out what is really on the screen. Never approximate.

1. A dev server, in the background, from the checkout you are in (a worktree needs its `npm ci`):
   `npx vite --port 5231 --strictPort`. The editor is `http://localhost:5231/app/`, the Homepage `/`.
2. A `ground` worker measures every part in `## Ground` with `ground.mjs` (box, type, colors, radius, padding and
   shadow, each by token name), copies the real component CSS into `$D/shared.css` and the real strings, and writes
   `$D/grounding.md`.
3. Read `grounding.md`. Spot-check one part yourself:
   `node $S/ground.mjs http://localhost:5231/app/ '<selector>' --depth 1` and compare. A mismatch, or a Gap that
   matters, goes back to the worker.
4. Stop the server: `pkill -f "vite --port 5231"`.

A new string is written by `writing.md`, in each language of the scope, into its option in the brief.

## 3. Several distinct options

Three or four directions that differ in kind (where the thing lives, what it is, how it is reached), not tweaks of
one. Each has a letter, a short name, its idea in one line and what it costs in one line. If you can't yet name three
that differ, show ASCII wireframes in chat and ask.

```bash
node $S/init.mjs $D "<Title>" a b c            # one question
node $S/init.mjs $D "<Title>" 1a 1b 2a 2b 3    # several questions: a group per number
```

Add the options to the brief's `## Options`: each one's letter, name, idea, cost, states (step 4), and its layout as
ASCII at the first size of the scope. That layout is the design; the builder makes it real. Fill `## Recommendation`
with your pick and why.

Then a `build` worker (opus) builds the canvas, the option pages and their states as `$S/building.md` describes, and
audits them clean. Its report names every place it departed from the brief: each one is yours to accept or send back.

## 4. Live states

Every artboard can be clicked through its states, and the canvas's chips switch them too (how: `$S/building.md`).
States every option lists unless one can't exist: `default`, each open popover or menu, `hover`, `empty`, `long`
(the longest real name or number), an error or disabled state where there is one.

## 5. Audit by script before showing anything

Run the audit yourself after every worker, even one that reports clean:

```bash
node $S/audit.mjs $D 2>&1 | tail -n 45
```

Findings go back to the builder as a `fix`, by `SendMessage` (it was seconds ago); one or two in one file you fix
yourself. Repeat until it prints `clean: nothing found`. Check each `data-audit-ok` the worker reports is a deliberate
case (a bead's own color, a panel row that is 36px by the design system); one that isn't goes back. What the audit
checks and its flags: `$S/building.md`. Report the audit as text: the head line, the last line, and what was let off.

## 6. Show it

```bash
SV=$MAIN/.claude/skills/bd-ux-design/serve.mjs   # the main checkout's copy: a worktree's goes away with the worktree
node $SV --status || (nohup node $SV > "$UX/.server.log" 2>&1 &)   # detached: outlives this session
node $SV $D --open               # prints the `lan:` and `tailnet:` URLs of the running one, opens Safari
```

Never start it with `run_in_background` (it would die with the session) and never stop one another session
started: `--status` prints the running one's URLs, or exits 1 when there is none.

Before showing, check `<aside data-recommendation>` says your pick and why, as the brief does.

**The final message of every round ends with the two URLs** of the design server, as printed: `lan:`
(`http://<local IP>:<port>/…`) and `tailnet:` (`http://100.x.y.z:<port>/…`). **Never give the owner `localhost`,
`127.0.0.1` or a file path** in place of them. A `not served` line is passed on as printed, with its reason; never stop a
running server to get the URLs without the owner's OK.

**One server for all the work.** It serves the whole `$UX` (`../bd-beads-ux`), not one topic: `/` is the homepage,
with a titled tile per topic (live preview, question, options, open comments, date, "Signed off" once
`canvas-options.html` exists), older prototypes and loose pages in a section below (one with nothing to preview gets no tile); each topic is at
`/<topic>/canvas.html`, and its header's ← goes back home. If one is already running (any session's, from any
worktree), this only prints and opens the topic's URL on it; a new topic needs no restart, it appears on the
homepage at once. It picks a free port from 4310, serves on 127.0.0.1, the local network IP and the tailnet IP, and reloads an open page when its files
change (the scroll place, size and states are kept). Don't stop it at the end of a session: it is the owner's place to
browse every design. Leave it running while the owner reviews. Give the owner, in a few lines: each option's letter, name, idea and trade-off, which
one you would pick and why, and how to comment: **C, then click a mockup, type, Enter**. Scroll down through the
options, or jump with the bar's option buttons (or ← →); the bar also switches size, theme, language and every state.

## 7. The comments loop

Each round, read the open comments and what the owner said in chat:

```bash
node $S/serve.mjs $D --comments          # "#4 b@ipad [open/dark/ru] at 412,96 on button.tile "Зеркало": text"
```

Each line gives the artboard, the view it was written in, the point in the artboard's own px and the element under
it. Per comment:
1. A clear ask: it goes into this round's `fix`, the comment lines as printed. A worker does it (resumed if its last
   report was minutes ago, else fresh); one or two in one file you fix yourself with a small Edit.
2. A judgement call (it contradicts a card, a memory or another comment, or it has two honest readings): ask first,
   and resolve nothing until answered. The answer goes into the brief's `## Decided`, then into a fix.
3. Read the worker's line per comment; one it left is a judgement call. Run the audit yourself. Only then mark each:
   `node $S/serve.mjs $D --resolve 4 "Tile label shortened to «Зеркало»; popover 288px."` The pin greys on the page.

Never delete a comment, and never resolve one you didn't act on: reply with the reason and leave it open. End the
round with one line per comment (number, what changed) and the audit's last line.

## 8. Sign-off

When the owner picks a direction:

1. **Cut the canvas.** `cp $D/canvas.html $D/canvas-options.html` (the round as it was), then in `canvas.html` keep
   only the chosen `<section>` (one per group when there were several questions), its final states, and the chosen name in `data-title`. The other options' files stay.
   Audit once more.
2. **The design system, in place, committed** (`DESIGN.md` §6). This is the only committed part, and it goes the
   normal way: a ticket in the docs repo (`docs/agents/issue-tracker.md`), a worktree from the `bd-worktree` skill, a
   PR by `docs/agents/pull-requests.md`. In the worktree a `design-system` worker writes the card, the tokens, the
   values that can't be tokens, the changed guideline and the copy, and runs the related tests and `npm run check`;
   its prompt names the worktree, the chosen option and the design ticket. Read its report and `git diff --stat`, read
   the card's diff, then commit.
3. **Serve it on the tailnet.** Once the design system is updated and checks pass, always: from the worktree run
   `npm run tailnet:start [port]` (tailnet only, never `funnel`; `tailnet:status` if one already runs) and give the
   owner the printed `https://<mac-name>.<tailnet>.ts.net:<port>` URL. Leave it running for them to verify;
   `npm run tailnet:stop` only once they confirm or the PR merges.
4. **The decisions, in tickets.** Write them into the design ticket: what was chosen and why, what was turned down
   and why, every state, the scope drawn, the strings in every app language (one the scope left out is
   written now, by `writing.md`), the control ids reused. Then the build tickets with
   `/bd-tickets`, each pointing at the card. No ticket whose only work is a person checking something.
5. **A memory**, so later sessions don't ask again: one file with the date of the sign-off, the choice, the owner's
   own words for each rule they set, the ticket and PR numbers, and "don't re-ask"; add its line to `MEMORY.md`.
6. **Left for a human**, said explicitly: what only the owner's eyes or hands can settle (a real iPad, a real
   trackpad), and which PR waits for their merge.

Leave the server running: other topics live on it too. `node $S/serve.mjs --stop` only when the owner asks.
