import { computed } from 'vue'
import { beadLabel } from '../../domain/beads'
import { rotationSwapsAxes } from '../../domain/grid'
import { projectColors } from '../../domain/layerBeads'
import { laidTurnOf } from '../../domain/framePlacement'
import { frameOf, projectNameOf, lastEditedFrameId } from '../../domain/layerRecord'
import { resolveProjectBead } from '../../domain/projectBead'
import { rowProgressOn, rowProgressPosition } from '../../domain/rowProgress'
import { shownDimensions } from '../../domain/projectExtent'
import { plural } from '../../i18n/plural'
import { fillBlanks } from '../../domain/fillBlanks'
import type { FlowDeps } from '../shell/flowDeps'

export type ProjectLabelsDeps = Pick<FlowDeps, 'currentProject' | 'messages' | 'locale'>

export function useProjectLabels(deps: ProjectLabelsDeps) {
  /** The woven layer's: its label, or an "unknown bead" placeholder when removed or never on this device. */
  const activeBeadLabel = computed(() => {
    const project = deps.currentProject()
    if (!project) {
      return undefined
    }
    const bead = resolveProjectBead(project)
    return bead ? beadLabel(bead) : deps.messages().projects.unknownBeadLabel
  })

  /** "Logo panel, 40 by 30 beads, 2 colors, row 12 of 30 done". */
  const projectLabel = computed(() => {
    const project = deps.currentProject()
    if (!project) {
      return undefined
    }
    const t = deps.messages()
    const colors = projectColors(project).length
    const dimensions = shownDimensions(project, lastEditedFrameId(project))
    const [columns, rows] = rotationSwapsAxes(laidTurnOf(project, lastEditedFrameId(project))) ? [dimensions.rows, dimensions.columns] : [dimensions.columns, dimensions.rows]
    const colorWords = plural(deps.locale(), colors, t.a11y.colorsCount)
    // With no Frame the canvas has no size to say: it is named as a Canvas.
    const parts = [
      frameOf(project)
        ? fillBlanks(t.a11y.projectLabel, { name: projectNameOf(project), columns, rows, colors: colorWords })
        : fillBlanks(t.a11y.canvasLabel, { name: projectNameOf(project), colors: colorWords }),
    ]
    if (rowProgressOn(project, lastEditedFrameId(project))) {
      const { current: position, total } = rowProgressPosition(project, lastEditedFrameId(project))
      parts.push(fillBlanks(t.a11y.progressDone, { row: position, total }))
    }
    return parts.join(', ')
  })

  return { activeBeadLabel, projectLabel }
}
