# ProgressBar: the bar of steps along the bottom of the Homepage and an Academy article, and the progress track (`src/components/canvas/StepBar.vue`, `StepPhoneBar.vue`, `ProgressTrack.vue`)

It says where on the page a reader is and takes them a step on: the Homepage's sections, an article's main headings. The editor has none: Row progress is each Frame's strip (MarginSheet card, Row progress strip), which draws the same track.

## Look

- **Left to right:** the counter ("1/4"), the track with a named dot per step, Back (quiet) and Next. Step 1 is the track's start and the last its end; the end dots stand in from the bar's sides (`--step-names-inset`), so no name runs past the track.
- **A dot** (`--step-dot`) is `track`, `accent` once passed; the current one is an `accent-strong` ring (`--step-dot-current`). Names are lowercase under the dots, the current one in `ink`.
- **Names that don't fit side by side:** only the current step's shows. The others keep their dots, and show their name in a tooltip above the dot while pointed at or focused. The names are measured, not counted.
- **Frame:** the canvas box's bottom, with its corners; on a page with no canvas box (an article) square, with a hairline on top. Where the screen has a bottom inset the bar grows by it, its content above it, so no dead band shows.
- **Next** is secondary on the Homepage, whose one primary button is the way into the editor, and primary in an article. Its arrow points down and Back's up, the way the page runs.

### The track

- A groove (`--track-height`, `track`) with the done share filled in `--track-fill`. A **spark** (`--spark-*`) rides the fill's leading edge with a tail.
- **A bar's spark** shows only between two dots; on a dot the current ring is its place.
- **Row progress's spark** rests unseen and shows only as it flares, so the track has no handle that looks draggable. Hidden before the first row is done.
- Once all is done the track is completely full; short of that it never is.

## Behavior

- **Forward flares, back does not:** a step on, or Row done, flares the spark; its values are in [interaction-and-motion.md](../../interaction-and-motion.md), Row progress. The Homepage's last section plays Pattern done's burst at the track's end.
- **Following a scroll there is no ease:** where the page gives its scroll (an article), fill and spark move with it directly. Safari restarts an interrupted transition from a stale place, which made the fill flicker.
- **Back** is off on the first step and **Next** on the last, each with its reason.
- **Reduced motion:** the fill steps, with no flare and no tail.

## Sizes and input

- **On a phone** (30rem and under) `StepPhoneBar` stands in its place, as dots don't fit: the current name, a segment per step filled in `accent` as far as you are, the counter, and Back and Next as large icon buttons, with room between for the Homepage's way in. A long name takes a second line rather than be cut.
- On a coarse pointer every dot has a `touch-target` area, and none lies over the next.

## Accessibility

- The bar is a `navigation` landmark. The track is a `progressbar` that says the step and its name.
- Each dot is a button named for where it goes, the current one `aria-current="step"`. A step whose name is hidden keeps it for a screen reader.
