import { forEachBead, hasBeads, type BeadMap } from './canvas'
import type { GridPosition } from './grid'

// A sheet always keeps the beads it gives up when it is made smaller and shows them again when it grows back; no bead
// passes between it and the layer under it (ADR 0066).

/** In the sheet's own rows and columns. */
export interface SheetBeads {
  beads: BeadMap
  /** Beyond its edge, out of sight; absent when there are none. */
  folded?: BeadMap
}

/** `shift` is how far its corner moves; `holds` names positions from its new corner. */
export function refitSheet(sheet: SheetBeads, shift: GridPosition, holds: (position: GridPosition) => boolean): SheetBeads {
  const beads: BeadMap = {}
  const folded: BeadMap = {}
  const place = (map: BeadMap, row: number, column: number, color: string) => {
    map[row] ??= {}
    map[row]![column] = color
  }
  const sort = (row: number, column: number, color: string) => {
    const at = { row: row - shift.row, column: column - shift.column }
    place(holds(at) ? beads : folded, at.row, at.column, color)
  }
  forEachBead(sheet.folded ?? {}, sort)
  forEachBead(sheet.beads, sort)
  return { beads, ...(hasBeads(folded) ? { folded } : {}) }
}

/** Every bead keeps its name. For a sheet whose positions are named by its layout: a Custom frame when its settings
 * change (ADR 0066). */
export function refoldSheet(sheet: SheetBeads, holds: (position: GridPosition) => boolean): SheetBeads {
  return refitSheet(sheet, IN_PLACE, holds)
}

const IN_PLACE: GridPosition = { row: 0, column: 0 }

/** Undefined takes the bead away. How a Frame command (Rotate Frame, a Technique change, Remove row/column) carries
 * the Folded beads with the rest. */
export function withEachBead(sheet: SheetBeads, move: (position: GridPosition, folded: boolean) => GridPosition | undefined): SheetBeads {
  const map = (from: BeadMap, folded: boolean): BeadMap => {
    const to: BeadMap = {}
    forEachBead(from, (row, column, color) => {
      const at = move({ row, column }, folded)
      if (!at) return
      to[at.row] ??= {}
      to[at.row]![at.column] = color
    })
    return to
  }
  const folded = sheet.folded && map(sheet.folded, true)
  return { beads: map(sheet.beads, false), ...(folded && hasBeads(folded) ? { folded } : {}) }
}
