import type { FrameLayout } from '../frameLayout'
import { ramp, type Role, type RoleBead } from './roles'

/** The Ombré for every Shape (ticket 1336): from the middle out amber, brown, then black, a crystal edge on the last
 * round. The blends are dithered across each panel's round, so the shape stays mirror-symmetric about every panel's
 * middle. With `turning` (a Kaleidocycle) each part turns the three inside colors a step, so its faces cycle. */
export function ombreShape(layout: FrameLayout, turning = false): RoleBead[] {
  const rounds = Math.max(...layout.positions.map(({ row }) => row)) + 1
  const groups = new Map<string, number[]>()
  layout.positions.forEach(({ row, panel }, at) => {
    const key = `${row}:${panel}`
    groups.set(key, [...(groups.get(key) ?? []), at])
  })
  const across = new Map<number, number>()
  for (const held of groups.values()) {
    held.sort((a, b) => layout.positions[a]!.column - layout.positions[b]!.column)
    held.forEach((at, i) => across.set(at, held.length <= 1 ? 0 : Math.abs((i - (held.length - 1) / 2) / ((held.length - 1) / 2))))
  }
  return layout.positions.map(({ row, column, panel }, at): RoleBead => {
    if (row === rounds - 1) return { row, column, role: 'accent' }
    const order: Role[] = ['ground', 'body', 'light']
    const turn = turning ? layout.panels[panel]!.part % 3 : 0
    const [dark, mid, light] = [...order.slice(turn), ...order.slice(0, turn)] as [Role, Role, Role]
    const t = rounds <= 2 ? 1 : row / (rounds - 2)
    const stops = [[0, light], [0.15, light], [0.55, mid], [0.9, dark], [1, dark]] as const
    return { row, column, role: ramp(stops, t, row, Math.round(across.get(at)! * 8)) }
  })
}
