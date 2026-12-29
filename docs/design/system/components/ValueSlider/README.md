# ValueSlider: a slider that picks one whole number (`src/components/ui/form/ValueSlider.vue`)

Used where a person feels for a value while watching its result: Convert image's How much to take (ConvertImage card, Step 4, Background). Any other number is a Stepper. Unlike QualitySlider it stops at every whole number of its range.

## Look

- **Head:** the name in `type-control` `ink`, an optional Info button after it for what is read once (Button card, Info button), and the value at the right in `type-meta` `ink` with tabular figures. A long name wraps, the value never does.
- **Track, filled part, thumb and their states:** as QualitySlider, in every theme. It has no disabled state.
- **Ends:** what the least and the most mean, in `type-meta-small` under the track's two ends, the least `muted`, the most `ink`. They never wrap.

## Sizes and input

- As wide as its column, the input `touch-target` tall.
- A native range, one Tab stop. Arrows step by one, Page Up and Page Down by a tenth of the range (at least one), Home and End go to the ends.

## Accessibility

- `aria-valuetext` is the value in words, as the head shows it. The ends are hidden from a screen reader.
- The Info button's name says what it explains.
