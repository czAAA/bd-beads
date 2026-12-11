# ValueSlider

A slider that picks one whole number over a range and writes the value above it: Convert image's How much to take (ConvertImage card, step 4), its one slider since the stepped converter (ticket 1356: the marks, the doubling scale, the origin, the reach, the second unit, the hint and the off state went with the sliders that used them). It has QualitySlider's track and thumb, but it moves through every whole number in its range rather than between three stops.

Designed in the ticket 0747 session (claude.ai canvas "Convert image wizard · sliders", link on ticket 0747 in the private docs repo).

## Parts

- **Head line:** the name in `control` (Inter 500 13, `ink`), and right-aligned the value in `meta` `ink`. The value never wraps.
- **The range:** a native `<input type="range">`, step 1, its min and max from the consumer, one Tab stop. Arrows step 1, Page Up and Page Down a tenth of the range (at least 1), Home and End go to the ends. `aria-valuetext` is the head's value in words.
- **Track, filled part and thumb** as QualitySlider: `slider-track` (4px, `radius-full`) in `track`, the filled part in `accent`, the thumb `slider-thumb` (20px) in `ink` with a 2px `canvas` ring; the input `touch-target` (44px) tall. Its states (hover, focus-visible ring 2px outside the thumb, dragging at `slider-thumb-scale`, disabled) are QualitySlider's.
- **The ends**, `space-4` under the track, each centred under its end of the thumb's travel: the min in `meta-small` `muted`, the max in `meta-small` `ink`.
- **Info button:** optional (ticket 0817), the Button card's Info button (16px `info` icon, `space-4` after the name) for help a person reads once, such as what the setting changes; its Tooltip holds the help and its accessible name says what it explains ("What Tolerance does").

## Layout and text

- Full width of its column, with the thumb's half-width kept free at each end so the ends' labels sit under the thumb's centre.
- The head's name wraps in a long language; the value and the ends never wrap.
- Light, dark and high contrast as QualitySlider.

## Acceptance

- [ ] Every whole number between the ends can be reached by drag and by keys; Home and End reach the ends.
- [ ] The head and `aria-valuetext` follow the value.
- [ ] At 320px nothing overflows and no label overlaps another.

Hand-written and repo-owned; static rendition.
