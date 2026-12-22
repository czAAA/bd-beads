import { colorCatalogIds, findBead } from './beads'
import { FINISHES, type Finish } from './colorCatalog'
import type { ColorSource } from './convertColors'
import { NEW_PROJECT_DEFAULTS, type CreateProjectInput } from './createProject'
import { settingsOffDefault, TECHNIQUES, weaveSettings, type Technique, type TechniqueSettings } from './weave'

/** Width, the number of colors and the crop belong to the picture and are never kept (ADR 0010). */
export interface ConvertChoices {
  beadId: string
  technique: Technique
  techniqueSettings: TechniqueSettings
  /** None until a conversion has been made: the Bead's catalog applies. */
  source?: ColorSource
  /** None is every Finish. */
  finishes?: Finish[]
}

const FIRST_SETUP = { beadId: 'miyuki/delica/11-0', technique: 'peyote' } as const satisfies { beadId: string; technique: Technique }

export const FIRST_CONVERT_CHOICES: ConvertChoices = { ...FIRST_SETUP, techniqueSettings: weaveSettings(FIRST_SETUP) }

/** Undefined when it is not choices at all. Each part that no longer reads (a Bead that left the catalog, a
 * Technique or source this build lacks) is the first-time choice for that part. */
export function parseConvertChoices(raw: string): ConvertChoices | undefined {
  let saved: unknown
  try {
    saved = JSON.parse(raw)
  } catch {
    return undefined
  }
  if (typeof saved !== 'object' || saved === null || Array.isArray(saved)) return undefined
  const fields = saved as Record<string, unknown>
  const bead = typeof fields.beadId === 'string' ? findBead(fields.beadId) : undefined
  const technique = TECHNIQUES.find((known) => known === fields.technique)
  // A source an older build stored (the Bead's palette, the Default Palette, My beads) is the first-time choice.
  const source = [...colorCatalogIds(), 'exact'].find((known) => known === fields.source)
  const savedFinishes = Array.isArray(fields.finishes) ? (fields.finishes as unknown[]) : []
  const finishes = FINISHES.filter((finish) => savedFinishes.includes(finish))
  return {
    beadId: bead && !bead.retired ? bead.id : FIRST_CONVERT_CHOICES.beadId,
    ...(technique
      ? { technique, techniqueSettings: weaveSettings({ technique, techniqueSettings: numbersOf(fields.techniqueSettings) }) }
      : { technique: FIRST_CONVERT_CHOICES.technique, techniqueSettings: FIRST_CONVERT_CHOICES.techniqueSettings }),
    ...(source ? { source } : {}),
    ...(finishes.length > 0 ? { finishes } : {}),
  }
}

export function writeConvertChoices(choices: ConvertChoices): string {
  return JSON.stringify(choices)
}

function numbersOf(value: unknown): TechniqueSettings {
  if (typeof value !== 'object' || value === null) return {}
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, number] => typeof entry[1] === 'number'))
}

/** The New Project form's Bead and Technique where the person changed them from its defaults in this visit, else the
 * remembered ones. */
export function converterStart(
  form: CreateProjectInput,
  remembered: ConvertChoices,
): { start: CreateProjectInput; source?: ColorSource; finishes?: Finish[] } {
  const beadChanged = form.beadId !== NEW_PROJECT_DEFAULTS.beadId
  const techniqueChanged =
    form.technique !== NEW_PROJECT_DEFAULTS.technique || Object.keys(settingsOffDefault(form.techniqueSettings)).length > 0
  const start: CreateProjectInput = {
    ...form,
    beadId: beadChanged ? form.beadId : remembered.beadId,
    ...(techniqueChanged ? {} : { technique: remembered.technique, techniqueSettings: remembered.techniqueSettings }),
  }
  return { start, ...(remembered.source ? { source: remembered.source } : {}), ...(remembered.finishes?.length ? { finishes: remembered.finishes } : {}) }
}
