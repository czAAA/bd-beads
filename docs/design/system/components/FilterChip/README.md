# FilterChip: a pill that narrows a list while pressed (`src/components/ui/FilterChip.vue`)

It only narrows what a list shows. A setting is a Switch, a choice of view a SegmentedControl. The Projects library uses it for its Technique filter and picked day, the Activity map for its years (ProjectsLibrary card).

## Look

The words in `meta`, `ink`, no fill, a `line-strong` edge, `radius-full`. Text-sized, never wrapped. An icon follows the words only where a press takes the filter away.

## States

Pressed: `accent-strong` words on `elevated` with an `accent` edge.

## Behavior

Exactly one chip of a group is pressed. A lone chip is pressed while it shows, and a press clears it.

## Accessibility

Each is `aria-pressed`; a group is a `role="group"` named for what it filters.
