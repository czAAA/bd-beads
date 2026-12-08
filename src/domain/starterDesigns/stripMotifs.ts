import { describeWeave, type Weave } from '../weave'
import type { Role, RoleBead } from './roles'

/** The four motifs a Ring or Band repeats along its length (ticket 1336). */
export type StripMotif = 'stripes' | 'chevrons' | 'diamonds' | 'plaid'

/** A bead's place on a strip, in bead widths: `u` along the length from its start, `L` the length, `v` across from the
 * middle (signed) on a strip `W` beads wide. */
interface StripPlace {
  u: number
  L: number
  v: number
  W: number
}

/** Where every bead of a `rows` × `columns` strip lies, read from the bead centres of its Weave, so brick stitch and loom
 * work as peyote does. `lengthDown` says whether the length runs down the rows (peyote, loom) or along them (brick).
 * @internal The tests check the places; the app reads them through `stripMotif`. */
export function stripPlaces(rows: number, columns: number, weave: Weave, lengthDown: boolean): (StripPlace & { row: number; column: number })[] {
  const aspect = describeWeave(weave).cellAspect
  const centre = describeWeave(weave).center
  const [alongPitch, acrossPitch] = lengthDown ? [aspect, 1] : [1, aspect]
  const centres = Array.from({ length: rows * columns }, (_unused, at) => {
    const [row, column] = [Math.floor(at / columns), at % columns]
    const { x, y } = centre({ row, column }, 1, aspect)
    return { row, column, along: lengthDown ? y : x, across: lengthDown ? x : y }
  })
  const [minAlong, maxAlong] = [Math.min(...centres.map((c) => c.along)), Math.max(...centres.map((c) => c.along))]
  const [minAcross, maxAcross] = [Math.min(...centres.map((c) => c.across)), Math.max(...centres.map((c) => c.across))]
  const L = maxAlong - minAlong + alongPitch
  const W = lengthDown ? columns : rows
  return centres.map(({ row, column, along, across }) => ({
    row,
    column,
    u: along - minAlong + alongPitch / 2,
    L,
    v: (across - (minAcross + maxAcross) / 2) / acrossPitch,
    W,
  }))
}

/** A repeat of period P centred on the length, the rest split evenly at both ends: a place's phase, 0 to P. */
function phase({ u, L }: StripPlace, period: number): number {
  const repeats = Math.max(1, Math.floor(L / period))
  return (((u - (L - repeats * period) / 2) % period) + period) % period
}

type Motif = (place: StripPlace) => Role

const MOTIFS: Readonly<Record<StripMotif, Motif>> = {
  stripes: (place) => {
    const period = Math.max(4, Math.round(place.W * 0.9))
    const f = phase(place, period) / period
    if (place.W >= 7 && Math.abs(place.v) >= (place.W - 1) / 2 - 0.01) return 'accent'
    if (f < 0.14) return 'body'
    if (f < 0.3) return 'light'
    return f < 0.44 ? 'body' : 'ground'
  },
  chevrons: (place) => {
    const period = Math.max(4, place.W + 1)
    const f = ((phase(place, period) + Math.abs(place.v)) % period) / period
    if (f < 0.25) return 'body'
    return f >= 0.5 && f < 0.75 ? 'light' : 'ground'
  },
  diamonds: (place) => {
    const period = Math.max(4, place.W + 1)
    const ph = phase(place, period)
    const half = (place.W - 1) / 2
    const d = Math.abs(ph - period / 2) + Math.abs(place.v)
    if (d <= half * 0.25 + 0.3) return 'accent'
    if (d <= half * 0.6 + 0.3) return 'light'
    if (d <= half + 0.3) return 'body'
    return Math.min(ph, period - ph) + (half - Math.abs(place.v)) <= half * 0.35 ? 'light' : 'ground'
  },
  plaid: (place) => {
    const period = Math.max(6, place.W + 1)
    const ph = phase(place, period)
    const half = (place.W - 1) / 2
    const across = Math.abs(place.v)
    const warp = across < 0.6 ? 'body' : Math.abs(across - half * 0.66) < 0.6 ? 'light' : undefined
    const weft = Math.abs(ph - period / 2) < 1.1 ? 'body' : Math.min(ph, period - ph) < 0.6 ? 'light' : undefined
    if (warp && weft) return 'accent'
    return warp ?? weft ?? 'ground'
  },
}

/** A Ring's or Band's design: its motif repeated along the length with both ends matched at the clasp. */
export function stripMotif(motif: StripMotif, rows: number, columns: number, weave: Weave, lengthDown: boolean): RoleBead[] {
  return stripPlaces(rows, columns, weave, lengthDown).map((place) => ({ row: place.row, column: place.column, role: MOTIFS[motif](place) }))
}
