import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { withoutComments } from '../testUtils/styleSources'

/** Every value in design-values.css (and so in its copy at the top of the design system's bundle.css) is still used by
 * the app (ticket 1368). */
const repo = resolve(__dirname, '../..')
const VALUES = 'src/styles/design-values.css'

/** Values the app never reads, because what draws them (a canvas, a PDF, a timer) can't read CSS: each is copied into
 * TypeScript, and the file named here says so or holds the copy equal. */
const COPIED: Record<string, string> = {
  '--area-band': 'src/rendering/frameHandles.ts',
  '--area-band-edge': 'src/rendering/overlayRenderer.ts',
  '--area-band-fill': 'src/rendering/overlayRenderer.ts',
  '--area-bar-gap': 'src/rendering/frameHandles.test.ts',
  '--area-cut': 'src/rendering/overlayRenderer.ts',
  '--drawing-bead-pitch': 'src/academy/beadSketch.ts',
  '--drawing-needle-gap': 'src/academy/beadSketch.ts',
  '--frame-control-offset': 'src/rendering/referenceImage.ts',
  '--frame-landing-width': 'src/rendering/heldFrame.test.ts',
  '--frame-taken-fill': 'src/rendering/heldFrame.test.ts',
  '--frame-taken-met-fill': 'src/rendering/heldFrame.test.ts',
  '--frame-turn-duration': 'src/rendering/frameTurn.test.ts',
  '--margin-band-full': 'src/rendering/marginSizes.test.ts',
  '--margin-band-inset': 'src/rendering/marginSizes.test.ts',
  '--margin-border-inset': 'src/rendering/marginSizes.test.ts',
  '--margin-expanded-inset': 'src/rendering/marginSizes.test.ts',
  '--margin-expanded-inset-compact': 'src/rendering/marginSizes.test.ts',
  '--mirror-axis-dash': 'src/rendering/overlayRenderer.ts',
  '--mirror-axis-soft': 'src/rendering/overlayRenderer.ts',
  '--mirror-axis-width': 'src/rendering/overlayRenderer.ts',
  '--pattern-done-delay': 'src/rendering/rowMotion.test.ts',
  '--pattern-done-restore': 'src/rendering/rowMotion.test.ts',
  '--print-letter-balance': 'src/domain/color.ts',
  '--print-letter-squeeze': 'src/rendering/chartVector.ts',
  '--replace-dim-opacity': 'src/rendering/replaceDim.test.ts',
  '--replace-dim-row-mark': 'src/rendering/replaceDim.test.ts',
  '--replace-outline-case': 'src/rendering/replaceDim.test.ts',
  '--replace-outline-width': 'src/rendering/replaceDim.test.ts',
  '--rotate-copy-tap-hold': 'src/composables/ui/useRotateCopy.test.ts',
  '--rotate-copy-wait': 'src/composables/ui/useRotateCopy.test.ts',
  '--row-dim-delay': 'src/rendering/rowMotion.test.ts',
  '--row-glint': 'src/rendering/rowMotion.test.ts',
  '--row-glint-duration': 'src/rendering/rowMotion.test.ts',
  '--row-glint-peak': 'src/rendering/rowMotion.test.ts',
  '--row-glint-span': 'src/rendering/rowMotion.test.ts',
  '--row-glint-step': 'src/rendering/rowMotion.test.ts',
  '--save-ring-label-time': 'src/composables/project/useSaveReminder.ts',
  '--slogan-hold': 'src/homepage/slogan.ts',
}

/** Values of a look approved before it is built (DESIGN.md §6), by the ticket that builds it, which their comment names
 * too. Once the app reads one, take it off this list. */
const PENDING: Record<string, string> = {}

const read = (path: string) => readFileSync(join(repo, path), 'utf8')
/** A source less its comments. HTML's are cut by splitting: a single regex pass can leave a new `<!--` behind. */
const uncommented = (source: string) =>
  withoutComments(source)
    .split('<!--')
    .map((part, index) => (index === 0 ? part : part.slice(part.indexOf('-->') + 3)))
    .join('')
    .replace(/(^|\s)\/\/.*$/gm, '$1')

function sources(dir: string): string[] {
  return readdirSync(join(repo, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = `${dir}/${entry.name}`
    if (entry.isDirectory()) return sources(path)
    // Not testUtils' styleFiles: a value may be read from TypeScript alone.
    return /\.(vue|ts|css)$/.test(entry.name) && !entry.name.endsWith('.test.ts') && path !== VALUES ? [path] : []
  })
}

/** A read of `name`: any mention that isn't declaring it. */
const readsIt = (text: string, name: string) => new RegExp(`(?<![A-Za-z0-9_-])${name}(?![a-z0-9-])(?!\\s*:)`).test(text)
const declaredIn = (css: string) => [...css.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;{}]+)/g)].map(([, name, value]) => ({ name: name!, value: value! }))

const values = uncommented(read(VALUES))
const declarations = declaredIn(values)
const names = [...new Set(declarations.map((declaration) => declaration.name))]
const app = [...sources('src'), 'index.html', 'app/index.html', 'privacy/index.html', '404.html', 'academy/index.html'].map((path) => uncommented(read(path))).join('\n')
/** Names built in code, as `var(--pattern-done-spark-${n})`: the prefix reads them all. */
const builtPrefixes = [...app.matchAll(/(?<![a-z0-9_])(--[a-z0-9-]+-)\$\{/g)].map(([, prefix]) => prefix!)

/** What the app reads, and what a read value or a rule of design-values.css is made from. */
function used(): Set<string> {
  const rules = values.replace(/--[a-z0-9-]+\s*:[^;{}]+;/g, '')
  const outside = `${app}\n${rules}`
  const live = new Set(names.filter((name) => readsIt(outside, name) || builtPrefixes.some((prefix) => name.startsWith(prefix))))
  // A Set visits what is added while it is walked, so a value made from a value made from another is reached too.
  for (const name of live) {
    for (const declaration of declarations.filter((each) => each.name === name)) {
      for (const [, from] of declaration.value.matchAll(/var\((--[a-z0-9-]+)/g)) if (names.includes(from!)) live.add(from!)
    }
  }
  return live
}

describe('design-values.css', () => {
  const live = used()

  it('holds no value that nothing in the app uses', () => {
    expect(names.length).toBeGreaterThan(100)
    // Remove it here and in bundle.css; or, if TypeScript has to hold a copy, list it in COPIED.
    expect(names.filter((name) => !live.has(name) && !(name in COPIED) && !(name in PENDING))).toEqual([])
  })

  it.each(Object.entries(COPIED))('%s is still declared, unread by the app and named in %s', (name, file) => {
    expect(names).toContain(name)
    expect(live).not.toContain(name)
    expect(read(file)).toMatch(new RegExp(`${name}(?![a-z0-9-])`))
  })

  it.each(Object.entries(PENDING))('%s waits for ticket %s, which its comment names', (name, ticket) => {
    expect(live).not.toContain(name)
    expect(read(VALUES)).toMatch(new RegExp(`${name}:[^\\n]*/\\*[^\\n]*ticket ${ticket}`, 'i'))
  })

  it('holds every value the top of the design system bundle declares, so none outlives its removal there', () => {
    const bundle = uncommented(read('docs/design/system/components/bundle.css'))
    const blocks = [...bundle.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, selector]) => /^\s*(:root|\[data-theme)/.test(selector!))
    const known = new Set([...names, ...declaredIn(read('src/styles/tokens.css')).map((declaration) => declaration.name)])
    const bundled = [...new Set(blocks.flatMap(([, , body]) => declaredIn(body!).map((declaration) => declaration.name)))]
    expect(bundled.length).toBeGreaterThan(100)
    expect(bundled.filter((name) => !known.has(name))).toEqual([])
  })
})
