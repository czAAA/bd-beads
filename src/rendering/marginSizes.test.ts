import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MARGIN_PX } from './marginSizes'

const repo = resolve(__dirname, '../..')
const read = (path: string) => readFileSync(resolve(repo, path), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/** The custom properties a stylesheet declares, by name. */
const declared = (path: string) => new Map([...read(path).matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]))
const sheets = { 'src/styles/design-values.css': declared('src/styles/design-values.css'), 'docs/design/system/components/bundle.css': declared('docs/design/system/components/bundle.css') }
const tokens = JSON.parse(read('docs/design/system/tokens.json')) as Record<'spacing' | 'radius', { tokens: { name: string; value: string }[] }>
const tokenPx = new Map([...tokens.spacing.tokens, ...tokens.radius.tokens].map(({ name, value }) => [name, value]))

/** Each value of `MARGIN_PX` by its path, and what mirrors it: a design-system token, a CSS custom property of the
 * MarginSheet card, or nothing, with the reason. */
const MIRROR: Record<string, { token: string } | { css: string } | { none: string }> = {
  'scale.band': { none: 'the sheet’s script scales by it; CSS never reads the rule' },
  'scale.min': { none: 'the sheet’s script scales by it; CSS never reads the rule' },
  'scale.max': { none: 'the sheet’s script scales by it; CSS never reads the rule' },
  'scale.demo': { none: 'the sheet’s script scales by it; CSS never reads the rule' },
  'legible.text': { none: 'the sheet’s browser test holds every word it draws to it' },
  'legible.button': { none: 'the sheet’s browser test holds every button it draws to it' },
  'band.full': { css: '--margin-band-full' },
  'band.stacked': { css: '--margin-band-stacked' },
  'band.compact': { css: '--margin-band-compact' },
  'band.folded': { css: '--margin-band-folded' },
  'place.full.top': { css: '--margin-band-inset' },
  'place.full.side': { css: '--margin-band-inset' },
  'place.full.border': { css: '--margin-border-inset' },
  'place.compact.top': { css: '--margin-band-top-compact' },
  'place.compact.side': { css: '--margin-band-inset-compact' },
  'place.compact.border': { css: '--margin-border-inset-compact' },
  'foot.full.side': { css: '--margin-band-inset' },
  'foot.full.bottom': { token: 'space-12' },
  'foot.compact.side': { css: '--margin-band-inset-compact' },
  'foot.compact.bottom': { css: '--margin-band-inset-compact' },
  'sheetRadius.full': { css: '--margin-sheet-radius' },
  'sheetRadius.compact': { none: 'only the canvas draws the compact sheet’s corners' },
  borderRadius: { css: '--margin-border-radius' },
  tool: { css: '--margin-tool' },
  tab: { css: '--margin-tab' },
  strip: { css: '--margin-strip' },
  nameLeast: { none: 'the band’s script fits the name’s chip by it' },
  'nameGap.mouse': { token: 'space-4' },
  'nameGap.touch': { token: 'space-12' },
  moveWidth: { css: '--frame-handle-hit-width' },
  gap: { token: 'space-4' },
  'icon.full': { none: 'an IconButton’s icon size is a prop, not CSS' },
  'icon.compact': { none: 'an IconButton’s icon size is a prop, not CSS' },
  'pass.pillPad': { none: 'only the canvas draws the current pass’s pill' },
  'pass.tick': { none: 'only the canvas draws the current pass’s tick' },
  'expanded.inset.full': { css: '--margin-expanded-inset' },
  'expanded.inset.compact': { css: '--margin-expanded-inset-compact' },
  'expanded.numbers': { none: 'the rulers’ own gap at 100% (rulerScale), drawn by the canvas alone' },
  'expanded.pitch.wide': { none: 'the view’s fit zooms by it; CSS never reads it' },
  'expanded.pitch.narrow': { none: 'the view’s fit zooms by it; CSS never reads it' },
  'expanded.narrowAt': { none: 'a drawing area’s width the fit reads, not a size CSS draws' },
  'expanded.tablet.rails': { none: 'the room the two rails take, which the layout is chosen by; CSS sizes each rail' },
  'expanded.tablet.progress': { none: 'about what Row progress takes, which the layout is chosen by' },
  'expanded.tablet.pillGap': { token: 'space-8' },
  'expanded.tablet.pillEdge': { token: 'space-4' },
  'expanded.phone.gutter': { css: '--margin-phone-gutter' },
  'expanded.phone.foot.upright': { none: 'about what the foot takes, which the corner buttons’ layout is chosen by' },
  'expanded.phone.foot.sideways': { none: 'about what the foot takes, which the corner buttons’ layout is chosen by' },
  'expanded.phone.numbers.left': { none: 'about what the row numbers take, which the layout is chosen by' },
  'expanded.phone.numbers.top': { none: 'about what the column numbers take, which the layout is chosen by' },
  'expanded.phone.mostPitch': { none: 'the view’s fit zooms by it; CSS never reads it' },
}

/** Every number in a nested record, by its dotted path. */
function leaves(record: object, prefix = ''): [string, number][] {
  return Object.entries(record).flatMap(([key, value]) => (typeof value === 'number' ? [[`${prefix}${key}`, value] as [string, number]] : leaves(value as object, `${prefix}${key}.`)))
}

describe('MARGIN_PX', () => {
  it('says for every value what mirrors it', () => {
    expect(leaves(MARGIN_PX).map(([path]) => path).sort()).toEqual(Object.keys(MIRROR).sort())
  })

  it.each(leaves(MARGIN_PX))('%s matches its CSS twin', (path, px) => {
    const mirror = MIRROR[path]
    if ('token' in mirror) expect(tokenPx.get(mirror.token), mirror.token).toBe(`${px}px`)
    if ('css' in mirror) {
      for (const [sheet, values] of Object.entries(sheets)) expect(values.get(mirror.css), `${mirror.css} in ${sheet}`).toBe(`${px}px`)
    }
  })
})
