import { readdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { channelsOf } from '../domain/color'
import { canvasBackgrounds, marginColorOf } from '../rendering/canvasBackgrounds'
import type { Article } from '../domain/academyArticle'
import { framesOf, weaveOfLayer } from '../domain/layerRecord'
import { LOCALES } from '../domain/locale'
import { rowsOrder } from '../domain/rowOrder'
import { articlesIn } from './articles'
import { project as rowDoneProject } from './articles/weave-peyote/row-done.demo'
import { loadLocale } from '../i18n/useI18n'
import { demosOf, kindOfFiles, missingDemos } from './demos'
import { SEA_GLASS } from './seaGlass'

const article = (names: string[]): Article => ({
  title: 'A demo',
  lead: 'Lead',
  category: { kind: 'app', area: 'start', icon: 'pencil' },
  readTime: 1,
  order: 1,
  blocks: [{ kind: 'paragraph', text: [] }, ...names.map((name) => ({ kind: 'demo' as const, name }))],
})

/** How far two colors are in RGB, 0 to 441. */
const apart = (a: string, b: string): number => {
  const [x, y] = [channelsOf(a), channelsOf(b)]
  return Math.hypot(x.r - y.r, x.g - y.g, x.b - y.b)
}

describe('an Article’s demos (tickets 1397, 1417)', () => {
  // A demo named in an article whose Project file isn't beside it would show an empty figure: it fails here instead.
  it('has a Project file or a run, and not both, for every demo its articles name, in every language', () => {
    const missing = LOCALES.flatMap((locale) => articlesIn(locale).flatMap(({ slug, article }) => missingDemos(slug, article).map((name) => `${locale}: articles/${slug}/${name}.openbeads or ${name}.demo.ts, one`)))
    expect(missing).toEqual([])
  })

  it('has a name for a screen reader in every language, no two alike, for every demo an article names and no other (ticket 1540)', async () => {
    const used = new Set(LOCALES.flatMap((locale) => articlesIn(locale).flatMap(({ article }) => demosOf(article))))
    for (const locale of LOCALES) {
      const names = (await loadLocale(locale)).academy.demos
      expect(Object.keys(names).sort(), locale).toEqual([...used].sort())
      expect(new Set(Object.values(names)).size, locale).toBe(used.size)
    }
  })

  it('names a demo with no Project file beside its article as missing', () => {
    expect(missingDemos('no-such-article', article(['nowhere']))).toEqual(['nowhere'])
  })

  // A demo's file decides what it plays: one Project file or one run, never neither and never both.
  it('plays a Project file or a run, and fails on neither or both', () => {
    expect(kindOfFiles(true, false)).toBe('canvas')
    expect(kindOfFiles(false, true)).toBe('run')
    expect(kindOfFiles(false, false)).toBeUndefined()
    expect(kindOfFiles(true, true)).toBeUndefined()
  })

  it('lists an article’s demos in their order', () => {
    expect(demosOf(article(['first', 'second']))).toEqual(['first', 'second'])
    expect(demosOf(article([]))).toEqual([])
  })

  const root = new URL('./articles/', import.meta.url)
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((path) => path.endsWith('.openbeads'))
  interface Stored {
    paletteCodes?: Record<string, string>
    layers: { encodedBeads?: { colors: string[] } }[]
  }
  const stored = (path: string) => (JSON.parse(gunzipSync(readFileSync(new URL(path, root))).toString()) as { projects: Stored[] }).projects
  const beadsIn = (project: Stored) => project.layers.flatMap((layer) => layer.encodedBeads?.colors ?? [])
  const seaGlass = Object.values(SEA_GLASS)

  it('holds beads of the three Sea glass colors only, each under its Delica code in the Palette (ticket 1482)', () => {
    expect(files).not.toEqual([])
    for (const project of files.flatMap(stored)) {
      expect(beadsIn(project).filter((hex) => !seaGlass.some((color) => color.hex === hex))).toEqual([])
      for (const { hex, code } of seaGlass) expect(project.paletteCodes?.[hex]).toBe(code)
    }
  })

  // "How to weave peyote" counts its thread for this band: 6 beads wide, 12 high, 23 passes (`ThreadLength.vue`).
  it('opens the Row done run on a 6 by 12 band in Sea glass, woven in 23 passes', () => {
    const band = rowDoneProject('Frame 1')
    const [frame] = framesOf(band)
    expect(frame!.name).toBe('Frame 1')
    const beads = Object.values(frame!.beads).flatMap((row) => Object.values(row))
    expect(beads).toHaveLength(6 * 12)
    expect(new Set(beads)).toEqual(new Set([SEA_GLASS.base.hex, SEA_GLASS.second.hex]))
    expect(rowsOrder({ ...weaveOfLayer(band, 'canvas'), rows: 12, columns: 6 }).count).toBe(23)
  })

  // A bead the color of the keep-out margin vanishes into it (a black one on a dark margin reads as grey teeth).
  it('uses no bead color, in any demo, that blends into the margin, on any Canvas color in either theme', () => {
    expect(files).not.toEqual([])
    const beads = new Set(files.flatMap(stored).flatMap(beadsIn))
    const blending = (['light', 'dark'] as const).flatMap((theme) =>
      canvasBackgrounds(theme).flatMap((_, index) => {
        const margin = marginColorOf(theme, index + 1)
        return [...beads].filter((bead) => apart(bead, margin) < 30).map((bead) => `${theme} ${index + 1}: ${bead} on ${margin}`)
      }),
    )
    expect(blending).toEqual([])
  })
})
