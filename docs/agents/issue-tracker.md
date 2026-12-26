# Issue tracker

Issues are tracked as markdown files under `.scratch/`, one flat file per ticket, named `NNNN-slug.md`, the number zero-padded. `.scratch/` is a symlink into the private docs repo `bd-beads-docs`, cloned next to this one.

- `.archive/` holds resolved tickets, moved there once PR opened.
- Tickets stay flat: every open ticket is `.scratch/NNNN-slug.md`, never in a per-feature or per-epic folder. The slug is a few lowercase words, hyphenated.

## Ticket numbers

A new ticket or spec takes the highest number in use plus one, counted across `.scratch/`, `.scratch/.archive/` and `docs/specs/` (one number space). Reserve it with `bash scripts/next-ticket.sh [--spec] <slug>...`: it pulls the docs repo, pushes a stub per slug at once (so a parallel session can't take the same number) and prints the paths; overwrite each stub with the ticket and commit and push as below. Never pick a number by hand.

Numbers are written with four digits, in file names and in text ("ticket 0071", "Blocked by: 0071").

A number is never reused, and a ticket keeps its number when it moves to `.archive/`.

Specs are not tickets: a spec is kept in `docs/specs/` (`NNNN-<slug>.md`), never in `.scratch/` or its archive.

## Ticket format

```markdown
# NNNN: Title, saying the outcome in the user's words

**What to build:** what changes for the person using the app, and why. Cause and known limits, if found, follow as paragraphs.

**Spec:** NNNN (the spec this one implements, a file `docs/specs/NNNN-*.md`), if any

**Blocked by:** None (can start immediately) | NNNN, NNNN (what each one brings)

**Status:** needs-triage

- [ ] One checkable outcome per line
- [ ] ...
- [ ] Every Academy Article that names or shows what changed is updated, or none does
- [ ] The ticket is archived in the docs repo and pushed
```

- The Academy box is on every ticket that changes something a maker sees or does (`CODING_STANDARDS.md`, The Academy shows the app as it is); leave it out of the rest.
- `**Status:**` holds exactly one triage label (`docs/agents/triage-labels.md`); a ticket with a branch or worktree being worked on is at least `ready-for-agent` or `ready-for-human`.
- Sections a larger ticket may add under the checklist: `### <group>` headings to split the checklist, and `### Done when` for the checks that close it.
- On closing, tick every box that was done, say in the ticket what was left out and why, set `**Status:** done`, and move the file to `.archive/` in the docs repo, committed and pushed at once (all one command: Archiving, below). Closing happens when the PR that completes the ticket is open and ready for review, not at the merge; a PR that is one step of a larger ticket doesn't close it. If review finds something wrong or missing, the ticket comes back: moved out of `.archive/`, `**Status:** ready-for-agent`, what is open unticked.

## Workflow

- **Creating an issue**: `bd-tickets` skill writes a new `.scratch/NNNN-slug.md`, then commits it to `bd-beads-docs` `main` and pushes at once (`git -C ../bd-beads-docs add -A && git -C ../bd-beads-docs commit -m "ticket NNNN: ..." && git -C ../bd-beads-docs push`)
- **Triaging**: `bd-triage` skill reads and updates a ticket's `**Status:**` line, set to one of the triage labels
- **Resolving**: archive the ticket (below) once the PR that completes it is ready for review. The archive is part of the work, but it is not part of the code PR

## Archiving

One command, from a code checkout or worktree, never by hand. It commits that ticket's file alone and pushes it, whatever else is uncommitted in the shared docs clone.

```bash
node scripts/archive-ticket.ts <number>                                          # every box done
node scripts/archive-ticket.ts <number> --open "<words of the box>" --left "<what was left out and why>"
node scripts/archive-ticket.ts --reopen <number> --open "<words of the box>"     # the ticket comes back
```

`--open` and `--left` may repeat. Write anything else the ticket should say into the file first: the command takes the file as it is in your clone.
