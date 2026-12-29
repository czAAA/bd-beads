import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { channelsOf, contrastRatio, mix } from '../domain/color'

// The pairs of `danger` and `button-line` (accessibility.md, Contrast; ticket 0855): `danger` is text at 4.5:1 on every
// surface it is drawn on and a red of its own in light; a secondary button's border is its only edge in dark, so 3:1.
type Theme = 'light' | 'dark' | 'contrast'
interface ColorToken {
  name: string
  value: Record<Theme, string>
}
const tokens = (JSON.parse(readFileSync(join(__dirname, '../../docs/design/system/tokens.json'), 'utf8')) as { color: { tokens: ColorToken[] } }).color.tokens
const color = (name: string, theme: Theme) => tokens.find((token) => token.name === name)!.value[theme]

const ratio = (a: string, b: string) => contrastRatio(channelsOf(a), channelsOf(b))

const THEMES: Theme[] = ['light', 'dark', 'contrast']

describe.each(THEMES)('danger in %s', (theme) => {
  it.each(['canvas', 'surface', 'panel', 'elevated', 'box'])('reads at 4.5:1 or more on %s', (surface) => {
    expect(ratio(color('danger', theme), color(surface, theme))).toBeGreaterThanOrEqual(4.5)
  })

  it('carries its on-danger label at 4.5:1 or more', () => {
    expect(ratio(color('on-danger', theme), color('danger', theme))).toBeGreaterThanOrEqual(4.5)
  })
})

describe('danger in light', () => {
  it('is a red of its own, not the strong accent', () => {
    expect(color('danger', 'light')).not.toBe(color('accent-strong', 'light'))
  })
})

describe('button-line in dark', () => {
  it.each(['box', 'panel', 'elevated', 'canvas'])('shows at 3:1 or more against %s', (surface) => {
    expect(ratio(color('button-line', 'dark'), color(surface, 'dark'))).toBeGreaterThanOrEqual(3)
  })
})

// The kind labels (ticket 1047, KindLabel card): the word in its kind's color on that color at 12% over the surfaces
// What's new and the toast draw on; high contrast has no fill.
describe.each(THEMES)('the kind labels in %s', (theme) => {
  const tint = theme === 'contrast' ? 0 : 0.12
  it.each(['kind-new', 'kind-changed', 'kind-fixed'])('%s reads at 4.5:1 or more on its own tint', (kind) => {
    for (const surface of ['panel', 'elevated', 'canvas']) {
      const ground = mix(channelsOf(color(surface, theme)), channelsOf(color(kind, theme)), tint)
      expect(contrastRatio(channelsOf(color(kind, theme)), ground), surface).toBeGreaterThanOrEqual(4.5)
    }
  })
})

// The second accent (ticket 1121): the export buttons' label and edge on their soft fill, and a folded part's label on
// the panels; never the one accent.
describe.each(THEMES)('accent-2 in %s', (theme) => {
  it.each(['accent-2-soft', 'panel', 'elevated', 'canvas'])('reads at 4.5:1 or more on %s', (surface) => {
    expect(ratio(color('accent-2', theme), color(surface, theme))).toBeGreaterThanOrEqual(4.5)
  })

  it('is not the one accent', () => {
    expect([color('accent', theme), color('accent-strong', theme)]).not.toContain(color('accent-2', theme))
  })
})
