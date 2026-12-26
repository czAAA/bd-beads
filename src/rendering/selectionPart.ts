import { isFrameLayer } from '../domain/grid'
import { withLaidTurn } from '../domain/framePlacement'
import { withFrameSheet } from '../domain/frameSheet'
import { frameById } from '../domain/layerRecord'
import { frameWeave } from '../domain/layerWeave'
import { describeWeave } from '../domain/weave'
import type { Project } from '../domain/project'
import { frameRowMarks } from '../domain/rowProgress'
import { framePartArea, selectionExportProject } from '../domain/selectionExport'
import { selectionLayer, type Selection } from '../domain/selection'
import { trimmedArea } from './chartPageKey'
import { displayedCellOf } from './printPages'

/** A part of the Frame keeps the whole chart's numbers, so rows 12-20 print 12...20 as the full chart's do. A part
 * of the Canvas counts from 1 at its top left as seen, having no chart to match. None where a Selection can't be
 * exported. */
export function selectionPart(project: Project, selection: Selection, partName: string): Project | undefined {
  const part = selectionExportProject(project, selection, partName)
  const layer = selectionLayer(selection)
  if (!part || !isFrameLayer(layer)) return part
  const ref = layer
  const whole = withLaidTurn(project, undefined, ref)
  const cut = frameById(part, ref)!
  const { row, column } = framePartArea(project, selection)!
  const corners = [displayedCellOf(whole, { row, column }, ref), displayedCellOf(whole, { row: row + cut.rows - 1, column: column + cut.columns - 1 }, ref)]
  const origin = { across: Math.min(...corners.map((corner) => corner.across)), down: Math.min(...corners.map((corner) => corner.down)) }
  const chart = trimmedArea(whole, ref)
  const marks = frameRowMarks(whole, ref)
  // Each number stays with its own beads, counted from the part's own first column.
  const { columnCycle } = describeWeave(frameWeave(whole, ref))
  const inPart = (at: number) => (((at - column) % columnCycle) + columnCycle) % columnCycle
  const rows = Array.from({ length: cut.rows }, (_, at) => marks(row + at).map(({ first, last, column: beside }) => ({ first, last, ...(beside === undefined ? {} : { column: inPart(beside) }) })))
  return withFrameSheet(part, { ...cut, numberFrom: { across: chart.firstAcross - origin.across, down: chart.firstDown - origin.down, rows } }, { frame: ref })
}
