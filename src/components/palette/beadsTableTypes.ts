/** What the table's width and its rows leave of its columns. */
export interface BeadsTableForm {
  /** The code stands under the name, the grams under the beads. */
  folded: boolean
  codes: boolean
  grams: boolean
}

export interface BeadsTableTotal {
  colors: number
  beads: number
  weight?: string
  /** Behind the Info button: how the weight is worked out. */
  info?: { label: string; body: string }
}
