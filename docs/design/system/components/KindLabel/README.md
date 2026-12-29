# KindLabel: a Release note's kind, **New**, **Changed** or **Fixed** (`src/components/ui/KindLabel.vue`)

Beside each line of What's new (Homepage card) and of Update ready (Message card). It only names the kind: not a button, not a filter.

## Look

- The word in `meta-small`, lowercase by style, in the kind's color (`kind-new`, `kind-changed`, `kind-fixed`) on a `--kind-label-tint` of it, `radius-full`. Never wrapped or cut.
- **High contrast:** no fill, an edge in the kind's color.
- The three differ in lightness as well as hue.

## Behavior

Where several kinds are listed the order is New, Changed, Fixed: the biggest first, as a Version steps.
