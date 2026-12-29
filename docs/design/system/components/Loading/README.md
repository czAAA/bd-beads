# Loading: the waiting indicators (`src/components/ui/LoadingBeads.vue`, `LoadingState.vue`)

## Look

- **Unknown length:** three beads in `accent` that swell in turn. **A known share:** a track filled with `--track-fill`.
- Under it, the words say what is happening.
- **The splash,** before the app loads: the three beads alone, centred on the theme's background, drawn inline in `index.html`.

## Behavior

- **Nothing shows under `loading-delay`,** so fast work never flashes.
- **The busy button:** a pressed button that is working shows small beads before its words, which now say what is happening. They show from the press, with no delay, as the press is what the person is watching. A second press does nothing.
- **The busy row:** a Menu row that asks the server before it opens puts the small beads in the place of its mark once the delay has passed. It stays as it was otherwise, and a second press opens nothing twice.
- With reduced motion the beads stand still.

## Accessibility

- The beads are `aria-hidden`; the words are a `role="status"`.
- A busy button is `aria-disabled` and `aria-busy`, and a hidden status line says its new words once, as a button's own words changing under the focus are not read. A busy row is `aria-busy`.
