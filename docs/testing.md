# Testing

How tests are written in this repo. The commands are in the README's Checks; the review rules are in [`CODING_STANDARDS.md`](../CODING_STANDARDS.md).

This page holds the rules every test follows. The reference pages in `docs/testing/` are read only when the work is in their area:

| Page | Holds |
|---|---|
| [`testing/helpers.md`](testing/helpers.md) | Shared test helpers: every file in `src/testUtils/`, the `page` setup, and the helpers that drive the Tool pill and its sheets |
| [`testing/text-fit.md`](testing/text-fit.md) | Text fit checks: label widths, component fit, Tooltips, the guards, and their known limit |
| [`testing/worker.md`](testing/worker.md) | The Worker's tests: the Miniflare harness and its two seams |
| [`testing/ci.md`](testing/ci.md) | CI: what a pull request runs, the required checks, and why a pull request that changes only Markdown needs an admin merge |
| [`testing/browser-checks.md`](testing/browser-checks.md) | The offline shell's check, and the manual check of popups in real Safari |
| [`testing/visual-check.md`](testing/visual-check.md) | The visual check: what it draws, how it compares with the references, and which spec covers what |
| [`testing/performance-check.md`](testing/performance-check.md) | The performance check: every spec `npm run perf` runs, its options and its budgets |

## Running them

- **While working**: `npm run test:related -- <changed files>`, the tests related to the files named (`vitest related`), plus the tests `vitest related` can't see because they read source as text: every test that walks a folder (`scopedGlobal`, `importCycles`, `contrast`) and every test whose text names a changed file. It leaves out the `App.*.test.ts` files: the App imports everything, so almost any UI change would pull in every one of them. Name an App file as well (`npm run test:related -- src/ProgressBar.vue src/App.canvas.test.ts`) only when the change touches the App's wiring: a shell, a keyboard shortcut, a flow that spans components. It then runs on its own.
- **Before pushing**: `npm run check` (typecheck, lint and knip; it prints only what fails).
- **Before a pull request opens**: `npm run pr:ready` (`scripts/pr-ready.sh`), and `npm run visual -- <specs>` for the screens the change alters. It checks that the branch holds `origin/main` with nothing uncommitted, the Release notes guard and `npm run check`; exit 0 means ready. The full unit suite and the whole visual check are CI's.
- **Everything CI checks, here**: `npm run pr:ready -- --full`, only when asked for. After the quick checks it runs the unit suite and the visual check, whose failures run again alone and then on `origin/main`, so only the branch's own fail it; at 25 failures it stops and says what kind they are, as that many are an overloaded machine or a change to every screen. Its tests are those of `npm run test:full`, the whole unit suite once and then the whole visual check (`npm run visual`, [Visual baselines](#visual-baselines)), on a capable machine: at least 8 cores and 8 GB (free on Linux, all of it on macOS). Elsewhere it prints a skip line, and the suite's one run is CI's. `BD_FULL_TESTS=1` forces the run, `BD_FULL_TESTS=0` the skip; `BD_FULL_VISUAL=0` leaves the visual check out, only for a change nothing on screen can see (a script, a doc). On a capable Mac with Docker stopped it fails, saying the visual check did not run: start Docker rather than skip it. Never run `vitest run` unfiltered by hand.
- **One heavy run at a time on a machine**: `test:full` and every `npm run visual` take turns, whatever the worktree (`scripts/heavy-run.sh`), as several at once time out in each other's way. A run that prints `waiting for its turn` starts by itself; a second one in the same worktree is refused.
- Both test commands print little when green (the `agent` reporter with `--silent=passed-only`).
- Both run the browser component tests too (`*.browser.test.ts`, What's inside's whole tours among them) wherever Chromium is installed (`npx playwright install chromium`). A machine without it (the Pi) skips them; `BD_BROWSER_TESTS=0` skips them anywhere, and `=1` makes a missing Chromium an error.
- Vitest runs two workers on a machine that is not capable (more exhausted the Pi's memory) and more on one that is (`vite.workers.ts`). `BD_TEST_WORKERS=<count>` sets the count by hand: lower it when several sessions run tests on one machine.
- CI is the gate either way ([`testing/ci.md`](testing/ci.md)).

## Where a test goes

- A unit or component test sits beside its file as `<name>.test.ts`.
- Which Vitest project a test runs in (ticket 420) follows from where it sits and what it is called:
  - `page` (jsdom, one page shared by every file a worker runs): anything under `src/components/` or `src/homepage/`, every `src/App*.test.ts`, and any other test that needs a page or its storage (`document`, `window`, `localStorage`, `sessionStorage`, a canvas) named `<name>.dom.test.ts`.
  - `unit` (plain Node, no per-file isolation): everything else. A new domain, rendering or service test needs no setup. If it fails there on `document`, `window` or `localStorage` being undefined, rename it `.dom.test.ts`.
  - `browser` (real Chromium through Vitest browser mode, ticket 552): `<name>.browser.test.ts`, for layout facts jsdom cannot know (text that fits, a Tooltip kept on screen). It mounts one component at a width and language with `mountAt` (`src/testUtils/browserFit.ts`), which loads the app's own styles and fonts, and measures whether its text fits and its Tooltips stay on screen. It runs where Chromium is installed (`npx playwright install chromium`) and skips itself where it is not (the Pi); `BD_BROWSER_TESTS=1` turns a missing Chromium into an error, `=0` skips it. A `.browser.test.ts` is never run by `unit` or `page`. A `*.touch.browser.test.ts` runs in `browser-touch` instead, a page of its own with Playwright's `hasTouch`, so `(pointer: coarse)` matches as on an iPad (ticket 0962): switching CDP touch emulation off again left the shared page with no pointer at all on CI, and the next files lost their key chips. A file that plays for minutes (What's inside's whole tour) is named `*.long.browser.test.ts`, one per screen size, and starts first in its shard (`vite.sequencer.ts`), so it plays beside the other files, not after them.
  - In both, files share one module cache per worker within a project, so keep module state and `vi.mock` inside the file and undo what a test installs on a global (`vi.unstubAllGlobals()`, `vi.restoreAllMocks()`).
  - No setup file mocks a module (`vi.mock`): in some runs Vitest skips the mock for a whole worker, and any state in it leaks from file to file, so files fail by the order they ran in (ticket 1464). What every test needs replaced is a field of an exported object that the setup assigns, as `src/unitSetup.ts` does with `layerIds`.
- No test depends on when the real clock's minute (or hour, or day) turns: it fails in the runs that happen to cross one (ticket 1464). Fake the clock (`src/testUtils/fakeClock.ts`), or have a stand-in that keeps no time, as the Worker's rate limiter in `worker/test/harness.ts`.
- Why sharing: setting up jsdom per file was most of the suite's time. Measured on the Pi with 2 workers (ticket 420), the App files take 217 s wall and 374 s CPU sharing one page per worker and 378 s and 567 s isolated, so they share too.
- Test at the highest seam that already exists for the behavior, through its public interface, and don't add a seam only to reach an internal. Mount the whole App only when the App's wiring is the subject; otherwise test the domain function, the flow composable or the component on its own (ticket 253 moved logic tests down out of the App tests).
- A shell part's wiring (a panel control reaching its flow, the dialog it asks through) is tested by mounting that part under the real wiring with `mountShellParts` (`src/testUtils/shellHost.ts`, ticket 0618), not the App: `AppPanels.test.ts`, `AppDialogs.test.ts`. An App test is left for wiring that spans parts, such as a strip button opening its panel or the canvas reaching a flow.
- An App test proves the wiring (control → flow → storage or screen) with one happy path. Edge cases and every variant (each key, each guard, each label, each tool) live at the lowest level that has them: the shortcut table, the component, the flow. Use one language unless the language switch is the subject; the `Translations` type already makes every language complete. A mount costs 250–330 ms on the Pi, so every extra App mount is paid by every CI run (ticket 421).
- Assert each behavior at one level only (ticket 0599). The domain test holds the rule (which beads move, what is refused); the flow test what the flow decides (which layer, whether it asks, one Undo step, what it announces); the component test what it shows and emits; an App test only that a control reaches its flow. A test that repeats what a lower level asserts costs lines and run time and catches nothing more; how to cut one safely is in [Cutting tests](#cutting-tests). `bd-review` checks each new or grown App test against the lower levels.
- App-level tests are split by area: `src/App.<area>.test.ts`. Add to the file for the area, or start a new one; don't grow `App.test.ts`.

## Prior art to copy

| Kind | Copy | Notes |
|---|---|---|
| Pure domain logic | `src/domain/changeFrame.test.ts` | Plain inputs and outputs, no mounting |
| A flow composable that edits the Project | `src/composables/tools/useRotateSelectionFlow.test.ts` | Drives a real Edit and Undo through `editHarness` |
| A component on its own | `src/components/ui/MenuButton.test.ts`, `src/components/canvas/ProgressBar.test.ts` | `mount` with props, assert on what the person sees |
| The control registry and its keys | `src/composables/shell/controlRegistry.test.ts` | A duplicate key fails here |
| Drawing | `src/rendering/overlayRenderer.test.ts` | `recordingContext` writes down every draw call |
| A shell part's wiring | `src/components/shell/AppPanels.test.ts` | `mountShellParts(AppPanels, AppDialogs)`: the real wiring, no canvas |
| The App's wiring | `src/App.selection.test.ts` | Starts from a saved Project with `mountWithProject` |

## Shared test helpers (`src/testUtils/`)

What each helper file does is listed in [`testing/helpers.md`](testing/helpers.md); look there before writing a new one.

App code holds only what the app uses (ticket 0609): `npm run knip`'s second run, `knip --production`, leaves the tests and these helpers out and fails on a file or export only a test reaches. A fixture builder belongs here, not in `src/`. An export the app keeps that a test also names on purpose (a limit it counts with, a step it drives on its own, a reset hook) is tagged `@internal` in its doc comment with the reason, and that run leaves it out.

## Cutting tests

Deleting a test that repeats a lower level (ticket 0599) loses nothing only when each of these holds; the Frame's pilot found a gap with each.

1. For every test deleted, name the test that still asserts its behavior, at the level that owns it. If there is none, keep the assertion there instead, not back in the App.
2. Every binding a template makes between a control and its handler (`@cancel="onCancelRemoveFrame"`) stays driven by one test: nothing else notices a control no test presses.
3. A break caught before is still caught after. Run [`npm run test:missed`](#what-a-modules-tests-miss) on each module the test covered, before the cut and after it, and `diff` the two lists: a break only the second lists is one nothing notices any more, so the assertion that caught it goes back, at the level that owns it. Name an App test you cut or trim after the module in both runs (after deleting the whole file, in the first alone): the related tests leave the App tests out, so without it both lists miss what only it caught. For a browser component test set `BD_BROWSER_TESTS=1` in both runs, for the same reason.

## What a module's tests miss

`npm run -s test:missed -- <module> > <list>` (`scripts/missed-breaks.ts`, ticket 1451) breaks one module (`.ts`, or the script of a `.vue`) in every small way it knows, one break at a time, and lists those its tests let through, each with its line and what was changed: a comparison turned round or its limit moved by one, a condition always on or always off, a number one higher, a sum, a default, a clamp or a call left out. Test files given after the module are run on what the others let through.

- **Read the list, don't chase it.** Some missed breaks are harmless (a longer timeout, a guard for speed), so it has no passing score and never runs in CI. A missed break in a rule, a save or a refusal is a test to write.
- A break is tried on the module's own test files (those beside it with its name), and one they let through on the tests related to the module by its imports (`vitest related`) before it is listed. App tests are left out unless named, and so are the browser component tests unless `BD_BROWSER_TESTS=1`.
- It works in scratch copies of the checkout in the system's temporary folder, uncommitted files included, so the checkout can be edited meanwhile and a stopped run changes nothing in it. The tests run unbroken there first: it stops if they aren't green.
- A break that makes the tests run on without end is stopped and counts as caught. Those are named beside the progress, not in the list: check them if the machine was very busy, which can cause one too.
- The same module gives the same breaks in the same order, so two lists compare line by line.
- It tries as many breaks at once as Vitest has workers (`BD_TEST_WORKERS`). A long module takes many minutes: run it in the background.

## The one layout

One layout is the only layout (ADR 0046, ticket 412), so no unit test mocks a layout flag and an App test drives the Tool pill and the strip's sheets. The helpers that drive them are in `src/testUtils/pill.ts` ([`testing/helpers.md`](testing/helpers.md), The one layout's helpers).

Two things differ from a layout that keeps its controls on screen. Picking a Tool, a color or a Project closes the sheet it was picked in, so a test that reads the Palette again opens the sheet again. And a sheet that is open withholds the keyboard shortcuts and swallows the first press outside it on the canvas (a press on another control closes it and goes on, ADR 0101), so a test that presses a key or the canvas closes the sheet first (`sheet-close`).

## Stored-data compatibility

`src/domain/compatibility.dom.test.ts` opens every library and Project file format the app has ever written, from the literal fixtures in `src/domain/fixtures/`, except those only test devices held before the public release, which it refuses: library version 3 and file versions 3 and 4 (ticket 0391). The fixtures were written once and are never regenerated by the code under test. When the stored format changes, add a fixture for the new format and keep the old ones passing; never edit an existing fixture to make the test pass.

A Custom frame's beads are saved by layout position (ADR 0078), so each Frame shape has a golden layout in `src/domain/fixtures/layouts/<shape>.json`, checked by `frameShape.test.ts` (ticket 0632): a shape without one fails, and so does a builder that moves a position. A new shape writes its file once; a builder change that moves positions is a new layout version with a reader for the old one, never an edited golden file.

## Visual baselines

The visual check (`npm run visual`, [`testing/visual-check.md`](testing/visual-check.md)) compares against the reference screenshots in `e2e/visual/__screenshots__/`. Update them only when the look is meant to change, never to make a failing run pass, and say so in the pull request.

- The Project-grid references (the specs that compare through `e2e/support/referenceCheck.ts`): `UPDATE_REFERENCES=1 npm run visual -- <spec>`.
- The `toHaveScreenshot` references (every spec that calls it: `grep -l toHaveScreenshot e2e/visual/*.spec.ts`): `npm run visual:update -- <spec>` (rewrites only the images that differ).

A change can alter screenshots you didn't touch: a row added to a panel, a style that leaks out of its component, a renderer change every Canvas shows. CI's visual check catches those. A failure means a look meant to change gets its references remade (above), read and committed with the change; anything else is a bug to fix. Before the push, run the specs that open your screen (`grep -l <component or selector> e2e/visual/*.spec.ts`, then `npm run visual -- <specs>`). After a CI failure, `bash scripts/ci-failures.sh <pr>` lists the failed jobs and tests.

`Process from config.webServer was not able to start` means `npm run build` failed (the server builds first, `e2e/support/server.ts`) and Playwright hides why: run `npm run build` by hand to see it. Missing `esbuild`, `miniflare` or `wrangler` means `npm ci` is due.

To drive the built app by hand (time a step, check a hover) in WebKit at 2×, `npm run drive -- <script.ts>`: `scripts/drive.sh` shows the few lines the script needs.

The references are made on Linux, in CI's own image: `npm run visual` and `npm run visual:update` run there through Docker (`scripts/visual.sh`), and on a Mac without Docker they stop rather than draw references CI would refuse ([`testing/visual-check.md`](testing/visual-check.md)). Never commit a reference drawn by macOS's own Chromium. Commit the new images in the same commit as the change that alters the look. When a run fails, read its `diff.png` first (see `CLAUDE.md`'s context hygiene).
