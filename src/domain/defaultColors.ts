import { findBead } from './beads'
import miyukiDelica from '../data/defaultColors/miyuki-delica.json' with { type: 'json' }
import miyukiRound from '../data/defaultColors/miyuki-round.json' with { type: 'json' }
import toho from '../data/defaultColors/toho.json' with { type: 'json' }

/** `hex` is the color measured for the code. */
interface NamedDefault {
  code: string
  hex: string
}

/** For each Bead size, one code per color family of the Brand, by family id. Drafted from the measured colors by
 * `scripts/draft-default-colors.mjs` in the docs repo. */
interface DefaultColorsFile {
  id: string
  sizes: Readonly<Record<string, Readonly<Record<string, NamedDefault>>>>
}

// Needed before any catalog loads, so in the main bundle, unlike the lazy catalogs (ADR 0072). Imported by name, as the
// visual check reads this outside Vite: a new Color catalog brings its file and its line here, and a test fails without
// them.
const FILES: readonly DefaultColorsFile[] = [toho, miyukiDelica, miyukiRound]

/** @internal The default colors' test checks each against its catalog; the app asks `namedDefaults`. */
export const DEFAULT_COLOR_FILES: Readonly<Record<string, DefaultColorsFile>> = Object.fromEntries(FILES.map((file) => [file.id, file]))

/** Undefined for a Bead with no catalog or one whose catalog lists no codes in its size (TOHO Round 10/0 and 7/0),
 * which keeps the generic family colors. */
export function namedDefaults(beadId: string): Readonly<Record<string, NamedDefault>> | undefined {
  const bead = findBead(beadId)
  const catalog = bead?.formFactor.colorCatalog
  return catalog ? DEFAULT_COLOR_FILES[catalog]?.sizes[bead.size] : undefined
}

/** In any of its sizes, the one of this hex first, so a Palette knows its default colors whatever Bead its layers
 * are in (ADR 0103). */
export function defaultFamilyOf(catalog: string, code: string, hex: string): string | undefined {
  const picks = Object.values(DEFAULT_COLOR_FILES[catalog]?.sizes ?? {}).flatMap((size) => Object.entries(size).filter(([, pick]) => pick.code === code))
  return (picks.find(([, pick]) => pick.hex === hex) ?? picks[0])?.[0]
}
