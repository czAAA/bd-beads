/** The id names it in every language (`colorNames`). */
interface ColorFamily {
  id: string
  hex: string
}

/** Its name is a literal, the same in every language. */
interface Brand {
  id: string
  name: string
  /** The base of its catalog's swatches and the Palette of a Bead its catalog names no default colors for (ADR
   * 0100). Absent, the twelve stand in. A Project's Bead copy leaves them out. */
  colorFamilies?: readonly ColorFamily[]
}

/** `along` its width (its length through the hole) or `across` it, along its height. */
type HoleDirection = 'along' | 'across'

/** A new shape is a new row, not a new union member, and brings its Rotate canvas drawing, `rotate-canvas-<id>` in
 * the design system's icons (a test fails without it). */
interface FormFactor {
  id: string
  nameKey: string
  /** Share of the width: near sharp for a cylinder, a pill for a round bead, square for a cube. */
  roundness: number
  holes: { count: number; direction: HoleDirection }
  /** Absent for a Form factor whose Beads keep the default colors. */
  colorCatalog?: string
}

export interface Bead {
  /** `brand/form-factor/size`; never changed or reused (ADR 0072). */
  id: string
  brand: Brand
  formFactor: FormFactor
  size: string
  // `widthMm` is the length through the hole and `heightMm` the diameter across it (for a hole running `along`); the
  // Technique's Thread direction decides which way each is laid on its Grid.
  widthMm: number
  heightMm: number
  // Extra per bead for thread and slack between neighbours, which the manufacturer's dimensions omit. Empirical; absent
  // means none.
  widthCorrectionMm?: number
  // Absent when the maker publishes no figure.
  beadsPerKg?: number
  /** Left the catalog: kept for the Projects that hold it, offered nowhere (ADR 0072). */
  retired?: boolean
}

/** For a hole running along the width. */
export function beadPitchMm(bead: Pick<Bead, 'widthMm' | 'widthCorrectionMm'>): number {
  return bead.widthMm + (bead.widthCorrectionMm ?? 0)
}

/** Without a Form factor the hole runs along the width. */
export type BeadMeasures = Pick<Bead, 'widthMm' | 'widthCorrectionMm' | 'heightMm'> & { formFactor?: Pick<Bead['formFactor'], 'holes'> }

/** The slack goes with the thread. A hole that runs `across` the width turns the bead the other way. */
export function threadMeasures(bead: BeadMeasures): { alongMm: number; acrossMm: number } {
  const turned = bead.formFactor?.holes.direction === 'across'
  const [length, diameter] = turned ? [bead.heightMm, bead.widthMm] : [bead.widthMm, bead.heightMm]
  return { alongMm: length + (bead.widthCorrectionMm ?? 0), acrossMm: diameter }
}

/** To three significant digits, so a figure reads the same wherever it is shown. */
export function gramsPerBead(bead: Pick<Bead, 'beadsPerKg'> | undefined): number | undefined {
  return bead?.beadsPerKg ? Number((1000 / bead.beadsPerKg).toPrecision(3)) : undefined
}

/** Our words and hexes for the hue tags of TOHO's Japanese search data: every tag that is some code's only hue, so
 * each code has a swatch (Cream and Amber never stand alone). A color shared with Miyuki keeps id and hex. */
const TOHO: Brand = {
  id: 'toho',
  name: 'TOHO',
  colorFamilies: [
    { id: 'black', hex: '#1a1a1a' },
    { id: 'white', hex: '#ffffff' },
    { id: 'red', hex: '#e63746' },
    { id: 'orange', hex: '#f2994a' },
    { id: 'yellow', hex: '#f2c94c' },
    { id: 'green', hex: '#27ae60' },
    { id: 'teal', hex: '#2fb6ae' },
    { id: 'blue', hex: '#2f6fed' },
    { id: 'purple', hex: '#9b51e0' },
    { id: 'pink', hex: '#ec5990' },
    { id: 'brown', hex: '#8a5a3b' },
    { id: 'grey', hex: '#9aa0a6' },
    { id: 'lime', hex: '#a6d140' },
    { id: 'aqua', hex: '#5ec8e5' },
    { id: 'navy', hex: '#1f3a7a' },
    { id: 'beige', hex: '#e6d5b8' },
    { id: 'gold', hex: '#d4af37' },
    { id: 'silver', hex: '#c0c0c0' },
    { id: 'copper', hex: '#b87333' },
    { id: 'crystal', hex: '#dcebf2' },
    { id: 'iridescent', hex: '#8fb8de' },
  ],
}
/** Miyuki's families without "Mix": the names are the MIYUKI Beads Directory's, the hexes our own picks, measured
 * from no photo. A color shared with the twelve keeps its id and hex, so it is one color whichever Bead is open. */
const MIYUKI: Brand = {
  id: 'miyuki',
  name: 'Miyuki',
  colorFamilies: [
    { id: 'black', hex: '#1a1a1a' },
    { id: 'white', hex: '#ffffff' },
    { id: 'red', hex: '#e63746' },
    { id: 'orange', hex: '#f2994a' },
    { id: 'yellow', hex: '#f2c94c' },
    { id: 'green', hex: '#27ae60' },
    { id: 'blue', hex: '#2f6fed' },
    { id: 'purple', hex: '#9b51e0' },
    { id: 'pink', hex: '#ec5990' },
    { id: 'brown', hex: '#8a5a3b' },
    { id: 'grey', hex: '#9aa0a6' },
    { id: 'beige', hex: '#e6d5b8' },
    { id: 'gold', hex: '#d4af37' },
    { id: 'silver', hex: '#c0c0c0' },
    { id: 'crystal', hex: '#dcebf2' },
    { id: 'iridescent', hex: '#8fb8de' },
  ],
}

// TOHO numbers its colors in one series shared by every shape, so its Form factors share one catalog.
const CUBE: FormFactor = { id: 'cube', nameKey: 'cube', roundness: 0, holes: { count: 1, direction: 'along' }, colorCatalog: 'toho' }
const ROUND: FormFactor = { id: 'round', nameKey: 'round', roundness: 0.5, holes: { count: 1, direction: 'along' }, colorCatalog: 'toho' }
const DELICA: FormFactor = {
  id: 'delica',
  nameKey: 'delica',
  roundness: 0.1,
  holes: { count: 1, direction: 'along' },
  colorCatalog: 'miyuki-delica',
}

/** Drawn like TOHO's Round, but with Miyuki's own Color catalog. */
const MIYUKI_ROUND: FormFactor = { ...ROUND, colorCatalog: 'miyuki-round' }

type BeadParts = Omit<Bead, 'id'>

function defineBead(parts: BeadParts): Bead {
  const size = parts.size.replace('/', '-')
  return { id: `${parts.brand.id}/${parts.formFactor.id}/${size}`, ...parts }
}

export const DEFAULT_BEAD: Bead = defineBead({
  brand: TOHO,
  formFactor: CUBE,
  size: '1.5mm',
  widthMm: 1.5,
  heightMm: 1.5,
  // PROVISIONAL: from public seller listings' counts per gram. TOHO's Beads Per Kg Chart lists Cube 3mm and 4mm only.
  beadsPerKg: 92593,
})

// Every beads per kg below is its maker's (TOHO's Beads Per Kg Chart, tohobeads.net/grainbeads; Miyuki's Size and Bead
// Count Data, miyuki-beads.co.jp/english/seedbeads/seedgrain.html).
export const BEAD_CATALOG: readonly Bead[] = [
  DEFAULT_BEAD,
  defineBead({
    brand: TOHO,
    formFactor: ROUND,
    size: '11/0',
    // Manufacturer: 2.2mm across, 1.5mm long. The correction is measured: 9 beads span 15mm on a loom (~1.65 each).
    widthMm: 1.5,
    heightMm: 2.2,
    widthCorrectionMm: 0.15,
    beadsPerKg: 105300,
  }),
  defineBead({ brand: MIYUKI, formFactor: DELICA, size: '11/0', widthMm: 1.3, heightMm: 1.6, beadsPerKg: 200000 }),
  // Miyuki's size table gives an outer diameter (`heightMm`) and beads per 10 cm of strung beads, which gives the
  // length along the thread (`widthMm`, 100 / count). Every figure is "approx." there.
  defineBead({ brand: MIYUKI, formFactor: DELICA, size: '15/0', widthMm: 1.1, heightMm: 1.3, beadsPerKg: 350000 }),
  defineBead({ brand: MIYUKI, formFactor: DELICA, size: '10/0', widthMm: 1.7, heightMm: 2.2, beadsPerKg: 108000 }),
  defineBead({ brand: MIYUKI, formFactor: DELICA, size: '8/0', widthMm: 2.7, heightMm: 3, beadsPerKg: 30000 }),
  defineBead({ brand: MIYUKI, formFactor: MIYUKI_ROUND, size: '15/0', widthMm: 1, heightMm: 1.5, beadsPerKg: 250000 }),
  defineBead({ brand: MIYUKI, formFactor: MIYUKI_ROUND, size: '11/0', widthMm: 1.4, heightMm: 2, beadsPerKg: 110000 }),
  defineBead({ brand: MIYUKI, formFactor: MIYUKI_ROUND, size: '8/0', widthMm: 2.1, heightMm: 3, beadsPerKg: 39000 }),
  defineBead({ brand: MIYUKI, formFactor: MIYUKI_ROUND, size: '6/0', widthMm: 2.9, heightMm: 4.5, beadsPerKg: 12000 }),
  // TOHO publishes diameters (its Shape Chart) but no length, so `widthMm` is the diameter at the measured 11/0 ratio
  // (1.5 / 2.2). PROVISIONAL until measured. Beads per kg only where TOHO's chart has one.
  defineBead({ brand: TOHO, formFactor: ROUND, size: '15/0', widthMm: 1, heightMm: 1.5, beadsPerKg: 269400 }),
  defineBead({ brand: TOHO, formFactor: ROUND, size: '10/0', widthMm: 1.6, heightMm: 2.4 }),
  defineBead({ brand: TOHO, formFactor: ROUND, size: '9/0', widthMm: 1.8, heightMm: 2.6 }),
  defineBead({ brand: TOHO, formFactor: ROUND, size: '8/0', widthMm: 2, heightMm: 3, beadsPerKg: 41800 }),
  defineBead({ brand: TOHO, formFactor: ROUND, size: '7/0', widthMm: 2.4, heightMm: 3.5 }),
  defineBead({ brand: TOHO, formFactor: ROUND, size: '6/0', widthMm: 2.7, heightMm: 4, beadsPerKg: 16700 }),
  defineBead({ brand: TOHO, formFactor: ROUND, size: '3/0', widthMm: 3.7, heightMm: 5.5 }),
]

/** From before ids were built from their parts (ADR 0072). */
const LEGACY_BEAD_IDS: Readonly<Record<string, string>> = {
  'toho-cube-1.5mm': 'toho/cube/1.5mm',
  'toho-round-11-0': 'toho/round/11-0',
  'miyuki-delica-11-0': 'miyuki/delica/11-0',
}

/** Literals, the same in every language, as the maker names the shape on the bag. */
const FORM_FACTOR_NAMES: Readonly<Record<string, string>> = { cube: 'Cube', round: 'Round', delica: 'Delica' }

/** Its id where it has none (a test keeps that from shipping). */
export function formFactorName(formFactor: Pick<FormFactor, 'id' | 'nameKey'>): string {
  return FORM_FACTOR_NAMES[formFactor.nameKey] ?? formFactor.id
}

export function beadLabel(bead: Bead): string {
  return `${bead.brand.name} ${formFactorName(bead.formFactor)} ${bead.size}`
}

export function findBrand(id: string): Brand | undefined {
  return BEAD_CATALOG.find((bead) => bead.brand.id === id)?.brand
}

export function offeredBeads(): readonly Bead[] {
  return BEAD_CATALOG.filter((candidate) => !candidate.retired)
}

// Reads an id from before ids were built from their parts. Undefined for an id the catalog lacks (a custom Bead saved
// earlier, or one from an imported file): callers show an "unknown bead" placeholder (`resolveProjectBead`).
export function findBead(id: string): Bead | undefined {
  const current = LEGACY_BEAD_IDS[id] ?? id
  return BEAD_CATALOG.find((candidate) => candidate.id === current)
}

/** Without the retired flag and the Brand's color families, which are the catalog's to say (ADR 0078). The Form
 * factor is kept whole, as files hold it; its `colorCatalog` is read from the catalog too (`colorCatalogOf`). */
export function beadCopy(bead: Bead): Bead {
  const { retired: _retired, ...copy } = bead
  return { ...copy, brand: { id: bead.brand.id, name: bead.brand.name } }
}

/** Named by the registry's Form factor, never a Project's copy, so a Bead saved before it had a catalog gains it. */
export function colorCatalogOf(beadId: string | undefined): string | undefined {
  return beadId === undefined ? undefined : findBead(beadId)?.formFactor.colorCatalog
}

/** In the order the Beads name them. */
export function colorCatalogIds(): string[] {
  return [...new Set(BEAD_CATALOG.flatMap((bead) => (bead.formFactor.colorCatalog ? [bead.formFactor.colorCatalog] : [])))]
}

export function brandOfColorCatalog(catalogId: string): string | undefined {
  return BEAD_CATALOG.find((bead) => bead.formFactor.colorCatalog === catalogId)?.brand.id
}

/** Also the catalog's current Bead of its id when its copy has gone out of date (ADR 0072), which is then `outdated`
 * and shows "(as saved)". */
export function beadChoices(own: Bead | undefined): { candidates: Bead[]; outdated: boolean } {
  const candidates = offeredBeads().filter((bead) => bead.id !== own?.id || beadsDiffer(own, bead))
  return { candidates, outdated: candidates.some((bead) => bead.id === own?.id) }
}

/** Only what changes how a Project looks or weighs; names and labels do not count (ADR 0072). */
export function beadsDiffer(a: Bead, b: Bead): boolean {
  return (
    a.widthMm !== b.widthMm ||
    a.heightMm !== b.heightMm ||
    (a.widthCorrectionMm ?? 0) !== (b.widthCorrectionMm ?? 0) ||
    a.beadsPerKg !== b.beadsPerKg ||
    a.formFactor.roundness !== b.formFactor.roundness ||
    a.formFactor.holes.count !== b.formFactor.holes.count ||
    a.formFactor.holes.direction !== b.formFactor.holes.direction
  )
}

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

/** Undefined when it is missing or not the shape of a Bead: the catalog's Bead of the same id stands in then. */
export function readBeadCopy(stored: unknown): Bead | undefined {
  const bead = stored as Partial<Bead> | null
  const { brand, formFactor } = bead ?? {}
  const holes = formFactor?.holes
  const valid =
    typeof bead === 'object' && bead !== null &&
    typeof bead.id === 'string' && typeof bead.size === 'string' &&
    typeof brand?.id === 'string' && typeof brand.name === 'string' &&
    typeof formFactor?.id === 'string' && typeof formFactor.nameKey === 'string' && isNumber(formFactor.roundness) &&
    isNumber(holes?.count) && (holes.direction === 'along' || holes.direction === 'across') &&
    isNumber(bead.widthMm) && isNumber(bead.heightMm) &&
    (bead.widthCorrectionMm === undefined || isNumber(bead.widthCorrectionMm)) &&
    (bead.beadsPerKg === undefined || isNumber(bead.beadsPerKg))
  return valid ? withDelica11Corrected(beadCopy(bead as Bead)) : undefined
}

/** The catalog once had a Delica 11/0's sizes the wrong way round (1.6 along, 1.3 across). A copy with any other
 * numbers is left as it is. */
function withDelica11Corrected(copy: Bead): Bead {
  return copy.id === 'miyuki/delica/11-0' && copy.widthMm === 1.6 && copy.heightMm === 1.3 ? { ...copy, widthMm: 1.3, heightMm: 1.6 } : copy
}

/** The first of each key is kept, in order. */
export function uniqueBy<T>(items: readonly T[], key: (item: T) => string): T[] {
  return items.filter((item, index) => items.findIndex((other) => key(other) === key(item)) === index)
}

export function beadAfterPick(beads: readonly Bead[], current: Bead, pick: { brandId?: string; formFactorId?: string }): Bead | undefined {
  const brandId = pick.brandId ?? current.brand.id
  const inBrand = beads.filter((bead) => bead.brand.id === brandId)
  const formFactorId = pick.formFactorId ?? current.formFactor.id
  const inType = inBrand.filter((bead) => bead.formFactor.id === formFactorId)
  const pool = inType.length ? inType : inBrand
  return pool.find((bead) => bead.size === current.size) ?? pool[0]
}
