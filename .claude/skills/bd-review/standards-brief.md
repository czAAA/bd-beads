# Standards brief

Does the diff conform to this repo's documented coding standards?

## Read

- `CODING_STANDARDS.md` and `docs/testing.md`, in the worktree.
- `smells.md`, next to this brief: the smell baseline, applied even where the repo documents nothing.

Two rules bind the smell baseline:

- **The repo overrides.** A documented standard wins (e.g. deep modules over small interfaces); don't report a smell the repo endorses.
- **Smells are judgement calls**, named as such ("possible Feature Envy").

## Check

- (a) every violation of a documented standard, naming the rule;
- (b) any baseline smell, named;
- (c) for each test the diff adds, whether it is FIRST and worth having (flag overtesting as firmly as missing tests);
- (d) each comment on an added or changed line that "Comment a non-obvious why" (`CODING_STANDARDS.md`, Naming and comments) would drop, with the reason it goes: **hard** when it plainly restates the code or only cites a ticket, else judgement. Never a comment on a line the diff leaves alone;
- (e) for each App test (`src/App*.test.ts`) the diff adds or grows, which lower level already asserts the behaviour: search the tests of the domain rule, the flow and the component it goes through. If one does, the App test keeps only the wiring (the control reaches its flow, one happy path); name that lower test and the assertions to drop. An App test that repeats a lower level is **hard** (`docs/testing.md`, Where a test goes);
- (f) if the diff changes something a maker sees or does, whether an Academy Article still names or shows the old way (`CODING_STANDARDS.md`, The Academy shows the app as it is): search `src/academy/articles/*/en.md` for the changed controls' labels, and look at the pictures those Articles show of that screen. The diff won't show it, as what is wrong is the file it leaves alone. An Article or picture left out of date is **hard**.

**Hard:** a documented-standard breach, or an unambiguous bug. **Judgement:** every smell, and anything you are unsure of.

If the diff changes files in `e2e/visual/__screenshots__/`, read each changed image (crop it first) and say whether the change is the one the ticket asks for; an unexplained difference is **hard**.

Skip anything tooling enforces.
