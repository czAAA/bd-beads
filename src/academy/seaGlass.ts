import { addUsedColor, addedColorId, defaultPalette } from '../domain/palette'
import { setPalette } from '../domain/paletteEdits'
import type { Project } from '../domain/project'
import { STARTER_BEAD_ID } from '../domain/starters'

// The Academy's one bead palette, by role (the Academy card, Bead colors: Sea glass).

/** @internal Tests hold every demo to these. */
export const SEA_GLASS = {
  /** The field. */
  base: { code: 'DB1576', hex: '#54a5a9' },
  /** The pattern's shapes. */
  second: { code: 'DB1131', hex: '#d5ab7a' },
  /** The accent: a center, an edge. */
  accent: { code: 'DB235', hex: '#e86e58' },
} as const

export type SeaGlassRole = keyof typeof SEA_GLASS

/** Its swatch in a Palette that `withSeaGlass` gave the three. */
export function seaGlassSwatchId(role: SeaGlassRole): string {
  const { hex } = SEA_GLASS[role]
  return defaultPalette(STARTER_BEAD_ID).find((builtIn) => builtIn.hex === hex)?.id ?? addedColorId(hex)
}

/** For a run's editor: each Project's Palette holds the three under their Delica codes. */
export function withSeaGlass(projects: readonly Project[]): Project[] {
  return projects.map((project) => {
    let palette = project.palette
    let codes = project.paletteCodes ?? {}
    for (const { code, hex } of Object.values(SEA_GLASS)) {
      const added = addUsedColor(palette, hex, codes, { catalog: 'miyuki-delica', code })
      palette = added.ids
      codes = { ...codes, ...added.codes }
    }
    // Not an edit: which Project opens goes by `updatedAt`.
    return { ...setPalette(project, palette, codes), updatedAt: project.updatedAt }
  })
}
