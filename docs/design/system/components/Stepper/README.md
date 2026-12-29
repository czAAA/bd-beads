# Stepper: the − value + control for a counted number (`src/components/ui/form/AppStepper.vue`)

A Frame's edge cells have a compact − | + pair of their own (MarginSheet card).

## Look

One field, `field-height` tall, `field-line` edge, `radius-md`: a square button at each end, the value between hairlines in DM Mono.

## States

- **At a limit** that side's button is `faint`.
- **Locked,** the whole control is `faint` on `surface`, and its Tooltip says why.

## Behavior

- **Holding a button repeats,** faster and faster, until release or the limit. Mouse, touch, Enter and Space all hold.
- **Shift takes a larger step** where the setting has one; there the arrow keys step too.
- **A press on the number** turns it into a field in place, the same size. Enter or leaving it commits, Escape cancels. A number out of range goes to the nearest limit, and what isn't a number is dropped.

## Sizes and input

On touch − and + are at least `touch-target` wide and the number fills its cell, so no hit area lies over another. Typing gets the numeric keyboard, with a decimal sign where the setting takes one.

## Accessibility

− and + are named for what they do ("Fewer columns"), the number for what it counts and then its value.
