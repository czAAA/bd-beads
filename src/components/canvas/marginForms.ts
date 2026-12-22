// Each list is best first, as the room runs out.

/** All of them; without the maker; without the Technique's settings too; the name and the fold; the name alone. */
export type IdentityForm = 'all' | 'noMaker' | 'noSettings' | 'name' | 'alone'

export type IdentityPart = 'name' | 'technique' | 'maker'

/** All of them; without the size in cm; without the size in beads too; without the Bead; the legend alone. */
export type FactsForm = 'all' | 'noEstimate' | 'noSize' | 'noBead' | 'legend'
