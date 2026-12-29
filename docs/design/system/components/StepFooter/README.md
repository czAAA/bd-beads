# StepFooter: Convert image's six steps on a line, then Back and Next (`src/components/import/ConvertStepFooter.vue`)

Under the picture and the panel (or the phone's sheet) at every step and size. The Homepage's bar of sections is another one (ProgressBar card).

## Look

- **Bar:** `canvas`, a `panel-rule` edge on top, at least `--convert-step-foot-height`; it grows by the safe-area inset at its foot.
- **Step:** a numbered circle in `type-meta-small`, its name in `type-meta` beside it, and between two steps a line (`--convert-step-link`, `line-soft`) that takes the free width.
- **The line fills** with `accent-2` up to the current step.
- **Back** is a quiet text button, **Next** the primary one. On the last step Next is **Convert**, with no arrow.
- **The line beside them,** `type-meta`, right-aligned, wraps and is never cut. Before a picture it says why Next is off (`body`); on the last step it says where the beads go (`muted`, the name in `ink`); else there is none.

## States

| Step | Circle | Name |
|---|---|---|
| Done | `accent-2`, a `check` in `on-accent` | `muted` |
| Current | `accent-2`, its number in `on-accent`, an `accent-2` ring round it | `ink`, 500 |
| Not visited | a `line` edge, its number | `muted` |
| Shut: before a picture, every step but the first | a `line-soft` edge, its number | `faint` |

- **Hover** turns the edge and the name of a done or not visited step `ink`.
- **Off:** Back on the first step; Next without a picture; Convert without one, while a picture is read and while the colors are being reduced.

## Behavior

- **Any step can be pressed once a picture is in,** the ones ahead too: they run on defaults. Going back leaves the steps after it not visited.
- **Tooltip:** the step's one line, the same string as under the panel's title; on a shut step, why it is shut.
- **Motion:** the line grows to the next step over `duration-base`; nothing else moves, and reduced motion sets it at once.

## Sizes and input

- **Names give way to numbers by measure,** not by width or language: where names, buttons and line don't fit in one row, every step shows its number only. Nothing is lost, as the panel's title names the current step. Where even that is short of room, the line beside the buttons wraps narrower and the steps close up.
- **On a phone, two rows:** the numbers over the whole width, then the line, centred, over Back at the left and Next at the right. Steps and buttons are `touch-target`.

## Accessibility

- An ordered list; each step is a button named by its number and name, also when only the number shows. The current one is `aria-current="step"`, a shut one `aria-disabled`.
- Each step is its own Tab stop, in order, then Back and Next.
