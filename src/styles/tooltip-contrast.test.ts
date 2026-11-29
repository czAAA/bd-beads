import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { channelsOf, relativeLuminance, type Rgb } from '../domain/color'

// The solid Tooltip (tickets 327, 1271): its fill is the `elevated` surface in every theme, and its text passes WCAG
// 4.5:1 on it.
const tokens = readFileSync(join(__dirname, 'tokens.css'), 'utf8')
const values = readFileSync(join(__dirname, 'design-values.css'), 'utf8')

function block(css: string, theme: string): string {
  const start = css.indexOf(`:root[data-theme="${theme}"] {`)
  return css.slice(start, css.indexOf('}', start))
}

function token(css: string, theme: string, name: string): string {
  return new RegExp(`--${name}:\\s*([^;]+);`).exec(block(css, theme))![1]!.trim()
}

function ratio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

/** The last value `theme` gets for a design value: its own block's, else the block every theme starts from. */
function designValue(theme: string, name: string): string {
  const own = (selector: string) => {
    const start = values.indexOf(selector)
    return new RegExp(`--${name}:\\s*([^;]+);`).exec(values.slice(start, values.indexOf('}', start)))?.[1]?.trim()
  }
  return (theme === 'light' ? undefined : own(`:root[data-theme="${theme}"] {`)) ?? own(':root,\n:root[data-theme="light"] {')!
}

describe.each(['light', 'dark', 'contrast'])('the Tooltip in %s', (theme) => {
  const resolve = (value: string): string => {
    const ref = /^var\(--([a-z-]+)\)$/.exec(value)
    return ref ? token(tokens, theme, ref[1]!) : value
  }

  it('is filled solid with the elevated surface, blurring nothing', () => {
    expect(designValue(theme, 'tooltip-fill')).toBe('var(--elevated)')
    expect(values).not.toContain('--tooltip-blur')
  })

  it('keeps its text at 4.5:1 or more on its fill', () => {
    const fill = channelsOf(resolve(designValue(theme, 'tooltip-fill')))
    for (const color of [token(tokens, theme, 'ink'), resolve(designValue(theme, 'tooltip-muted'))]) expect(ratio(fill, channelsOf(color))).toBeGreaterThanOrEqual(4.5)
  })
})
