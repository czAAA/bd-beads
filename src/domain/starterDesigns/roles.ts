/** The colors a Starter's design is drawn in, by role (ticket 1336, ADR 0108): the generators say which role each bead
 * takes, and the Starter's manifest names a Delica code for each role it uses. */
export type Role = 'ground' | 'body' | 'light' | 'accent' | 'tip'

/** One bead position of a Frame with the role its design gives it. */
export interface RoleBead {
  row: number
  column: number
  role: Role
}

/** A 2×2 ordered dither's threshold for bead (a, b), so a blend of two colors reads as the checker a beader works. */
function threshold(a: number, b: number): number {
  const m = [0, 2, 3, 1]
  return (m[((Math.abs(a) & 1) << 1) | (Math.abs(b) & 1)]! + 0.5) / 4
}

/** The role along stops `[t, role]`, dithered between neighbouring stops that differ (the signed-off looks, ticket 1336). */
export function ramp(stops: readonly (readonly [number, Role])[], t: number, a: number, b: number): Role {
  if (t <= stops[0]![0]) return stops[0]![1]
  for (let i = 1; i < stops.length; i += 1) {
    const [t1, role1] = stops[i]!
    const [t0, role0] = stops[i - 1]!
    if (t <= t1) {
      if (role0 === role1 || t1 === t0) return role1
      return (t - t0) / (t1 - t0) > threshold(a, b) ? role1 : role0
    }
  }
  return stops[stops.length - 1]![1]
}
