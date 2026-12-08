import { describe, expect, it } from 'vitest'
import { kaleidocycleLayout, roundsLayout, kiteLayout, starLayout } from '../frameLayout'
import { ombreShape } from './ombreShape'

const DELICA = 1.6 / 1.3

describe('Ombré shape', () => {
  it.each([
    ['triangle', roundsLayout(3, 10, DELICA)],
    ['warped square', roundsLayout(4, 8, DELICA)],
    ['kite', kiteLayout(21, DELICA)],
    ['star', starLayout(9, DELICA)],
  ] as const)('colors a %s from amber at the middle to a crystal edge', (_name, layout) => {
    const roles = ombreShape(layout)
    const rounds = Math.max(...layout.positions.map((p) => p.row)) + 1
    layout.positions.forEach((p, i) => {
      if (p.row === rounds - 1) expect(roles[i]!.role).toBe('accent')
      if (p.row === 0) expect(roles[i]!.role).toBe('light')
    })
    expect(roles.some((r) => r.role === 'body')).toBe(true)
    expect(roles.some((r) => r.role === 'ground')).toBe(true)
  })

  it('is mirror-symmetric about every panel’s middle', () => {
    const layout = roundsLayout(3, 12, DELICA)
    const roles = ombreShape(layout)
    const groups = new Map<string, number[]>()
    layout.positions.forEach((p, i) => groups.set(`${p.row}:${p.panel}`, [...(groups.get(`${p.row}:${p.panel}`) ?? []), i]))
    for (const held of groups.values()) {
      held.sort((a, b) => layout.positions[a]!.column - layout.positions[b]!.column)
      held.forEach((at, i) => expect(roles[at]!.role).toBe(roles[held[held.length - 1 - i]!]!.role))
    }
  })

  it('turns a Kaleidocycle’s three inside colors a step each part, so its faces cycle', () => {
    const layout = kaleidocycleLayout(9, DELICA)
    const roles = ombreShape(layout, true)
    const centre = (part: number) => {
      const at = layout.positions.findIndex((p) => p.row === 0 && layout.panels[p.panel]!.part === part)
      return roles[at]!.role
    }
    const parts = Math.max(...layout.panels.map((p) => p.part)) + 1
    expect(parts).toBeGreaterThanOrEqual(4)
    expect(new Set([centre(0), centre(1), centre(2)]).size).toBe(3)
    expect(centre(3)).toBe(centre(0))
    // Not turned, every part has the same middle.
    const plain = ombreShape(layout)
    const same = (part: number) => plain[layout.positions.findIndex((p) => p.row === 0 && layout.panels[p.panel]!.part === part)]!.role
    expect(same(1)).toBe(same(0))
  })
})
