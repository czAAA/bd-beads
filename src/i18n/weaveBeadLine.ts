import { formFactorName, type Bead } from '../domain/beads'
import type { Technique } from '../domain/weave'
import type { Translations } from './translations'

/** A library tag's "{technique} · {bead}" (Shelf card): the Bead by its Brand and shape. */
export function weaveBeadLine(t: Translations, technique: Technique, bead: Bead | undefined): string {
  const name = bead ? `${bead.brand.name} ${formFactorName(bead.formFactor)}` : t.projects.unknownBeadLabel
  return `${t.techniques[technique]} · ${name}`
}
