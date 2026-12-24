import { nearestQuarterTurn } from './canvasOrientation'
import { frameContains, withColors, type BeadChange } from './canvas'
import { defaultAnswer, type DefaultRule } from './defaultAnswer'
import { frameShapeOf } from './frameShape'
import { frameCentreOnCanvas } from './framePlacement'
import type { FrameRef, GridPosition } from './grid'
import { beadIdOfLayer, beadsOfLayer, canvasOf, frameById, heldFrameById, withLayer, type Layered } from './layerRecord'
import { canvasWeave, frameWeave, sameBeadSize, sameWeave } from './layerWeave'
import type { Project } from './project'
import { coversOf } from './sheets'
import { mod, staggerOf } from './stagger'
import { describeWeave, positionStep } from './weave'

/** `shape`: its beads keep no Canvas rows. `weave`: not the Canvas's Technique, settings and turn. */
export type MergeBlock = 'shape' | 'weave'

export function mergeBlock(project: Layered, ref: FrameRef): MergeBlock | undefined {
  const frame = frameById(project, ref)
  if (!frame) return undefined
  if (frameShapeOf(frame)) return 'shape'
  const turn = nearestQuarterTurn(heldFrameById(project, ref)!.angle)
  const alike = sameWeave(frameWeave(project, ref), canvasWeave(project)) && turn === canvasOf(project).orientation
  return alike ? undefined : 'weave'
}

/** The picture stays as it was: the same Bead too, and no lean for the merge to straighten. */
function mergesClean(project: Layered, ref: FrameRef): boolean {
  const held = heldFrameById(project, ref)
  return (
    !!held &&
    !mergeBlock(project, ref) &&
    beadIdOfLayer(project, ref) === beadIdOfLayer(project, 'canvas') &&
    sameBeadSize(project, ref) &&
    held.angle === canvasOf(project).orientation
  )
}

export type RemoveFrameAnswer = 'merge' | 'remove' | 'copy'

const REMOVE_FRAME_DEFAULTS: readonly DefaultRule<{ project: Layered; ref: FrameRef }, RemoveFrameAnswer>[] = [
  { answer: 'merge', when: ({ project, ref }) => mergesClean(project, ref) },
]

export function removeFrameDefault(project: Layered, ref: FrameRef): RemoveFrameAnswer {
  return defaultAnswer(REMOVE_FRAME_DEFAULTS, { project, ref }, 'remove')
}

/** Where its middle lies, moved to the nearest line the Frame's stagger starts on, so every row keeps its stagger. */
function landingCorner(project: Project, ref: FrameRef): GridPosition {
  const { rows, columns } = frameById(project, ref)!
  const weave = canvasWeave(project)
  const described = describeWeave(weave)
  const centre = frameCentreOnCanvas(project, ref)!
  const box = described.blockBox({ row: 0, column: 0, rows, columns }, 1, described.cellAspect)
  const step = positionStep(weave)
  const row = Math.round((centre.y - box.y - box.height / 2) / step.down)
  const column = Math.round((centre.x - box.x - box.width / 2) / step.across)
  const stagger = staggerOf(weave)
  if (!stagger) return { row, column }
  const cycle = 2 * stagger.drop
  const first = describeWeave(frameWeave(project, ref)).staggerStart
  const line = stagger.along === 'rows' ? row : column
  const below = line - mod(line - first, cycle)
  const landed = line - below > cycle / 2 ? below + cycle : below
  return stagger.along === 'rows' ? { row: landed, column } : { row, column: landed }
}

/** What the Frame hid is cleared. Folded beads, out of sight, are not merged. The caller removes the Frame. */
export function mergedIntoCanvas(project: Project, ref: FrameRef): Project {
  const under = coversOf(project).find((cover) => cover.ref === ref)?.frame
  const corner = landingCorner(project, ref)
  const changes: BeadChange[] = []
  const canvas = beadsOfLayer(project, 'canvas')
  for (const [row, held] of Object.entries(canvas)) {
    for (const column of Object.keys(held)) {
      const at = { row: Number(row), column: Number(column) }
      if (under && frameContains(under, at)) changes.push({ ...at, color: null })
    }
  }
  const cleared = withColors(canvas, changes)
  const landed: BeadChange[] = []
  for (const [row, held] of Object.entries(beadsOfLayer(project, ref)!)) {
    for (const [column, color] of Object.entries(held)) landed.push({ row: corner.row + Number(row), column: corner.column + Number(column), color: color as string })
  }
  return withLayer(project, 'canvas', { beads: withColors(cleared, landed) })
}
