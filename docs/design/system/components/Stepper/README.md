# Stepper

The − value + control for every counted setting on desktop: Size, Drop.

- The desktop form of the phone's steppers, for every "−  value  +" in the app (Size, Drop; Convert image's Colors at most became a ValueSlider in ticket 0747): 40px tall, 40px buttons, the value in `meta` at 15px between hairlines.
- At the limit the button turns `faint` (e.g. − at Drop 1). A locked stepper is all `faint` on `surface`, and the reason is written under it, not hidden in a tooltip (a disabled control shows none).
- The Drop stepper (tickets 0477, 0691; brick stitch's was called Brick block) sits in each layer's Layer settings (LayerSettings card, ticket 0670) for peyote and for brick stitch, the Canvas's enabled at any time. Its buttons are "Fewer beads in each stitch" and "More beads in each stitch".
- Each button has its own name for screen readers: "Fewer columns", "More columns".
- Holding a button repeats (ticket 355): one step at once, after 400ms it keeps stepping, from every 160ms down to every 30ms, until release, pointer leave or the limit. Mouse, touch and Enter/Space all hold; a held press adds no step on release.
- The Frame panel's edge cells (Frame card) use the compact form: a joined − | + pair with no value, `picker-height` tall, 26px halves sharing a square seam, read as one control: the outer ends take the buttons' `radius-md` (not `radius-full`, which made a generic pill), the signs centred (tickets 0864, 0878). On a coarse pointer each half is `touch-target` (44px) wide and `picker-height-touch` tall, and its hit area is its own box, as wide as the half and as tall as the row, so neither half's pad lies over the other (ticket 0933). Each half is shaped by its own class (− or +), never by its place among siblings, since each button sits in its own Tooltip wrapper.
- The number is a button named for the setting and then the number it shows ("Width: 30", ticket 0856); tapping it turns it into a numeric input in place, same size and look. Enter or blur commits, Escape cancels, touch gets the numeric keyboard (`inputmode`, `decimal` where the setting takes decimals), an out-of-range number is clamped to min/max, empty or invalid input reverts. A locked stepper cannot be edited. The New Project number fields already take typing, so their compact up/down buttons only repeat. On touch − and + are at least `touch-target` wide, and the number's button fills its cell, which is its hit area, `touch-target` tall, so no pad lies over another (ticket 0962).

Hand-written from the Phase A sign-off (forms, screens and states); static rendition.
