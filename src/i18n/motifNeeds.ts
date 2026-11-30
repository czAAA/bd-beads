import { shapingSettings, weaveSettings, type Weave } from '../domain/weave'
import type { Motif } from '../domain/shelf'
import type { Translations } from './translations'

/** The Weave a Motif needs, in words (Shelf card): its Technique, with each grid-shaping setting where it is not the
 * default, or where the layer asked about differs: "Peyote, Drop 2". */
export function motifNeeds(t: Translations, motif: Pick<Motif, 'technique' | 'gridSettings'>, layer?: Weave): string {
  const own: Weave = { technique: motif.technique }
  const compared = layer?.technique === motif.technique ? weaveSettings(layer) : shapingSettings(own)
  const differing = Object.entries(motif.gridSettings).filter(([id, value]) => compared[id] !== undefined && compared[id] !== value)
  return [t.techniques[motif.technique]!, ...differing.map(([id, value]) => `${t.weaveSettings[id]!.label} ${value}`)].join(', ')
}
