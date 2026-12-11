# StepFooter

The bar of steps under Convert image (ticket 1350, D1; ConvertImage card, The stepped converter): numbered circles on a line that fills as steps are done, then Back and Next. **Approved 2026-12-10 (option 2C · Numbered line), built by ticket 1353** (`ConvertStepFooter`). The Homepage keeps its own Progress bar of sections (ProgressBar card); this is not that bar.

- **Place:** across the page's whole width under the picture and the panel (or the phone's sheet), on every step and every size. `--convert-step-foot-height` (56px) at least, `canvas`, a 1px `panel-rule` rule on top, padding 0 24, gap 12. Where a home indicator has an inset the bar grows by it, as the Progress bar does.
- **Steps:** six, each a button: a 24px (`space-24`) circle with a 2px edge and the step's number in `type-meta-small`, and beside it, 8 apart, the step's name in `type-meta`. Between two steps a `--convert-step-link` (2px) line that takes the free width (at least 8px).
- **States:**
  - **Done** (visited and set): the circle filled `accent-2` with a `check` icon (12px) in `on-accent`; the name `muted`; the line up to it filled `accent-2`.
  - **Current:** the circle filled `accent-2` with its number in `on-accent`, and a 2px `accent-2` ring 2px outside it; the name `ink` at 500; `aria-current="step"`, no press.
  - **Not visited:** a `line` edge, the number and the name `muted`; still a press target once a picture is read (going forward runs on defaults).
  - **Shut** (before a picture, every step after the first): `line-soft` edge, number and name `faint`, `aria-disabled`.
  - **Hover / focus:** the circle's edge and the number and name go `ink`; the focus ring is the KeyboardFocus card's.
- **Tooltip** on every step: its one line (copy/convert.md, Stepped converter), the same string as the panel head's line.
- **Names measured, not counted:** where the six names, Back, Next and the destination line don't fit on one row (a phone, a narrow window, a long language), every step shows its number only and keeps its name for a screen reader and its Tooltip. Where even that is short of room (a long language on a narrow tablet), the line beside the buttons wraps narrower and the lines between steps close up. The current step's name is in the panel's (or sheet's) head, so nothing is lost.
- **Back and Next** at the right, 8 apart: ← **Back**, the quiet 32px `sm` `text` button, disabled on step 1; **Next →**, the 32px `sm` primary button. On step 6 Next becomes **Convert** (primary, no arrow). The arrows point along the bar (`arrow-left`, `arrow-right`).
- **The line beside them** (`type-meta` `muted`, the name in `ink` 500, right-aligned, at most 17rem, wrapping, never cut): on step 6 the destination, "new Project · {name}" or "adds to · {Project}"; before a picture the reason Next is off, "Add a picture first." (`body`). On other steps nothing.
- **On a phone** the bar is two rows (padding 10 16 12, gap 8): the circles with numbers only, spread over the width, each a `touch-target` (44px) press area round its 24px circle, the line between centres; then the line above (centred) and ← Back at the left, Next / Convert at the right, each `touch-target` tall.
- **Motion:** the line's fill grows to the next step over `duration-base` (`ease-standard`) as Next is pressed; nothing else moves. No spark, no flare. Reduced motion steps it.
- **Keys:** the steps are one Tab stop each, in order, then Back and Next. Enter on a step goes to it.
