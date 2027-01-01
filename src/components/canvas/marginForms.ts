// Each list is best first, as the room runs out.

/** The line of facts on a sheet: from `noMaker` on, the name is cut; `alone` is the Technique and its settings. */
export const LINE_FORMS = ['all', 'noEstimate', 'noMaker', 'noBead', 'noSize', 'alone'] as const
export type LineForm = (typeof LINE_FORMS)[number]

export type IdentityPart = 'name' | 'technique' | 'maker'

/** The foot's facts. */
export const FACTS_FORMS = ['all', 'noOrder', 'noCounts', 'legend'] as const
export type FactsForm = (typeof FACTS_FORMS)[number]
