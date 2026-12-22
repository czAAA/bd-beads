import { beadLabel } from '../../domain/beads'
import { techniquesOf } from '../../domain/frameShape'
import type { FrameRef, Layer } from '../../domain/grid'
import { frameById, layerOf } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { rowProgressStarted } from '../../domain/rowProgress'
import { techniqueName } from '../../i18n/techniqueName'
import type { Translations } from '../../i18n/translations'

/** The Background comes from the theme (`useCanvasBackground`). The Project must have the layer. */
export function layerSettingsOf(project: Project, layer: Layer) {
  const { weave, bead } = layerOf(project, layer)!
  const frame = layer === 'canvas' ? undefined : frameById(project, layer)
  return {
    layer,
    technique: weave.technique,
    techniqueSettings: weave.techniqueSettings ?? {},
    ...(frame ? { techniques: techniquesOf(frame) } : {}),
    bead,
    ...(frame?.shape ? { frame } : {}),
    locked: !!frame && rowProgressStarted(project, layer as FrameRef),
  }
}

/** "Loom · Miyuki Delica 11/0". */
export function layerSummary(t: Translations, { technique, bead }: Pick<ReturnType<typeof layerSettingsOf>, 'technique' | 'bead'>): string {
  return [techniqueName(t, technique), bead && beadLabel(bead)].filter(Boolean).join(' · ')
}
