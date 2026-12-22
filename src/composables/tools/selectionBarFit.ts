/** In px. The items that don't show go under "…", so every gap, every divider and the "…" button itself count. */
export interface BarFitInput {
  /** The canvas box's width less the bar's edge margins. */
  room: number
  button: number
  /** The flex gap between two neighbours, and the bar's padding at each side. */
  gap: number
  side: number
  /** With its margins. */
  divider: number
  /** The widths of what leads the items (the move grip, the readout), in order. */
  lead: number[]
  /** Each item's group; a divider stands before the first item and wherever the group changes. */
  groups: number[]
}

function widthWith(input: BarFitInput, shown: number): number {
  const parts = [...input.lead]
  for (let i = 0; i < shown; i++) {
    if (i === 0 || input.groups[i] !== input.groups[i - 1]) parts.push(input.divider)
    parts.push(input.button)
  }
  if (shown < input.groups.length) parts.push(input.divider, input.button)
  return 2 * input.side + parts.reduce((sum, part) => sum + part, 0) + input.gap * Math.max(0, parts.length - 1)
}

/** All of them when they fit with no "…"; none when not even one does. */
export function fitItems(input: BarFitInput): number {
  for (let shown = input.groups.length; shown > 0; shown--) if (widthWith(input, shown) <= input.room) return shown
  return 0
}
