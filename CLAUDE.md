# Claude

This file documents how Claude Code and agent skills are configured for this repo.

## Agent skills

### Issue tracker

Issues are tracked as markdown files under `.scratch/`. See `docs/agents/issue-tracker.md`.

This repo is code only. Tickets (`.scratch/`), ADRs (`docs/adr/`), specs (`docs/specs/`), research (`docs/research/`, `reports/`, `research_notes/`) and the operations runbook (`docs/operations.md`) live in the private repo `czAAA/bd-beads-docs`, cloned next to this one and linked in at the same paths by gitignored symlinks (`bash scripts/link-docs.sh`; `bash scripts/migrate.sh` moves a machine from the old single repo). The code builds, lints and tests without it, so if a docs path is missing, proceed. Tickets, ADRs and specs are committed straight to the docs repo's `main` and pushed at once: no branch, no worktree, no PR (`git -C ../bd-beads-docs ...`).

### Triage labels

Default triage labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`, `done`. See `docs/agents/triage-labels.md`.

### Pull requests

Headline format `type:[ticketNumber] Description`, with type `feat`, `fix` or `ref`. See `docs/agents/pull-requests.md`.

### Implementing tickets

Standing orders for every implementation (incl. `bd-implement` skill); don't ask between steps:
1. Update local `main` from `origin/main` first.
2. Set up the worktree with the `bd-worktree` skill: it removes the stale worktrees (PR merged, nothing uncommitted, nobody running in them) without asking, then creates `../bd-beads-worktrees/bd-beads-<ticket>/` from fresh `origin/main`. Work only there.
3. When finished: run `/bd-review` (it fixes what it can), then commit, push, open PR.
4. Archive the ticket in the docs repo and push (not in the code PR) as soon as the PR that completes it is open and ready for review, without waiting for the merge: tick the boxes, say what was left out, set `**Status:** done`, move it to `.scratch/.archive/`. If review finds something wrong or missing, move it back out of `.archive/` and set its status to `ready-for-agent`. A PR that is only one step of a larger ticket doesn't archive it.
5. Serving the branch on the tailnet is opt-in: don't start it unless the user asks (the `bd-ux-design` skill is the exception: its sign-off and its design server serve unasked). When asked, from the worktree run `npm run tailnet:start [port]` (vite plus `tailscale serve`, tailnet only, never `funnel`) and give the user the printed `https://<mac-name>.<tailnet>.ts.net:<port>` URL. Leave it running for them to verify; `npm run tailnet:stop` once they confirm or the PR merges (`tailnet:status` shows the URL).
6. explicitly say whats left for a human

`/bd-implement-bulk <tickets>` (also reached as `/bd-implement -bulk <tickets>`) runs several tickets this way at once, one sub-agent and worktree each, merges their PRs one by one and removes each worktree once its PR is merged.

### Coding standards

Before writing code, read where it goes: the "Where new code goes" section of `CODING_STANDARDS.md`. Reviewing code, read the whole file: also the rules every change keeps, and what lint and tests already enforce. Writing tests: `docs/testing.md`.

### Domain docs

Single-context layout: one `CONTEXT.md` at the repo root (the core; its glossary is `docs/glossary/`), plus `docs/adr/` for architecture decision records (in the docs repo, linked in). See `docs/agents/domain.md`.

### Design

Design work (a mockup, a prototype, variants, a redesign, "how should X look") runs through the `bd-ux-design` skill: options on a local design page in `../bd-beads-ux/` (outside the repo, one server and a homepage for all of it), audited by script, nothing uploaded.

All UI work follows the openbeads design system (baseline v19, owned by this repo since ADR 0030), in `docs/design/system/`. `DESIGN.md` at the repo root is its entry point: the rule for which source wins, a map of where each topic lives, and the app-specific notes (the canvas `ProjectTheme`, light-only exports, bundled fonts). The design system wins for tokens, component specs, copy and artwork; `DESIGN.md` wins only for its app-specific notes. Use the role-named tokens from `docs/design/system/tokens.json`; don't hardcode colors, fonts, sizes or shadows. If a UI need isn't covered, or the app deliberately differs from a card, change the design system in place in the same commit (`DESIGN.md` §6): the card's `README.md`, tokens, `bundle.css` and `src/styles/design-values.css`. The repo is the source: don't sync from claude.ai into it. Only if the claude.ai copy needs to know a change, copy it back out from the repo, one way. Take icons, logo and favicon files from `docs/design/system/`; don't redraw them. The decision to follow the design system is ADR 0021; ADR 0030 makes the repo its owner.

## Context hygiene
- Search with grep/glob before reading; read with offset/limit, not whole large files.
- Don't re-read files already in context unless they changed.
- Pipe verbose command output (tests, builds, logs, installs) through tail -n 50 or grep.
- Run only the tests related to your change: `npm run test:related -- <changed files>` (`agent` reporter, `--silent=passed-only`, no `App.*` files; name an App file only when the App's wiring changed, `docs/testing.md`). Never `vitest run` unfiltered by hand. Before opening a PR run `npm run pr:ready` in the background, plus `npm run visual -- <specs>` for the screens the change alters: the full unit suite and the rest of the visual check are CI's (`docs/testing.md`, Running them). Run them here (`npm run pr:ready -- --full`) only when asked. Full runs and visual checks take turns on one machine, whatever the worktree: a `waiting for its turn` line is a queue, not a hang. `test:related` and `--full` run the browser component tests too where Chromium is installed, What's inside's tours among them. `BD_TEST_WORKERS=<count>` sets Vitest's workers by hand, for when several sessions test on one machine.
- Before pushing run `npm run check` (typecheck, lint, knip; prints only failures), not the three by hand.
- `.scratch/.archive/` is hidden from search (`.ignore`). Read an archived ticket only when a live one points at it, by `cat` in Bash.
- `.scratch`, `docs/adr`, `docs/specs`, `docs/research`, `docs/operations.md`, `reports` and `research_notes` are symlinks: ripgrep and `grep -r` don't follow a link met while walking a tree, so name the link with a trailing slash (`grep -rn term .scratch/`, `rg term docs/adr/`).
- The glossary is `docs/glossary/` (one file per area; index in its `README.md`): grep it for the term you need, don't read it whole.
- Never cat lock files, generated files, minified bundles, or large logs.
- Screenshots and visual-test artifacts (`test-results/`, `e2e/visual/__screenshots__/`) are images: each one read into context stays there for the rest of the session. Trust Playwright's text reporter (pass/fail, pixel-diff count) first; only `Read` an image when a diff genuinely needs visual judgment. Crop to the region under review before reading rather than reading a full-page screenshot. When a visual test fails, read the `diff.png` before reaching for `actual.png`/`expected.png` too.
