# FilterChip

A pill that narrows a list to what it names, pressed while it does (ticket 1333). One component (`src/components/ui/FilterChip.vue`) for every such chip: the library page's Technique filter (All · each Technique in the library) and its picked day ("Dec 7, 2026 ×"), and the Activity map's years ("Last year", then each year with data) (ProjectsLibrary card).

- **Shape:** the words in `meta`, `ink`, padding 2 10, no fill, a 1px `line-strong` edge, `radius-full`. Text-sized, never wrapped. An icon after the words only where pressing the chip takes the filter away (the picked day's 12px `close`).
- **Pressed:** `aria-pressed`; `accent-strong` words on `elevated` with an `accent` edge. Not pressed: `aria-pressed="false"`, and on a fine pointer the `hover-fill` under it.
- **Focus and touch:** the shared control's (`ui-control`): the `focus-ring` outline, and on a coarse pointer the 44px `touch-target` around it without growing the chip.
- **A group of chips** is one `role="group"` named for what it filters ("Technique", "Year"), chips 4 apart, wrapping. Exactly one chip of a group is pressed; a lone chip (the picked day) is pressed while it shows, and pressing it clears it.
- No new tokens or values. Not a toggle setting (use the Switch) and not a choice of view (use the SegmentedControl): it only narrows what a list shows.
