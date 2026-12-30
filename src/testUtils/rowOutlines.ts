import type { recordingContext } from './recordingContext'

type Calls = ReturnType<typeof recordingContext>['calls']

/** At 100% zoom, from the bead's box out to the middle of the rim's outer line: 1px of inset, then 3.45px. */
const OUT_PX = 1 + 3.45

/** Each stroke's shapes, a list of points apiece. */
export function strokedShapes(calls: Calls): { color: unknown; shapes: [number, number][][] }[] {
  let shapes: [number, number][][] = []
  return calls.flatMap(({ name, args, strokeStyle }) => {
    if (name === 'beginPath') shapes = []
    if (name === 'moveTo') shapes.push([])
    if (['moveTo', 'lineTo', 'arcTo'].includes(name)) shapes.at(-1)?.push([args[0] as number, args[1] as number])
    return name === 'stroke' ? [{ color: strokeStyle, shapes }] : []
  })
}

/** The box of the beads each of the current row's rims goes round, at 100% zoom: `[x, y, width, height]`. */
export function outlinedBoxes(calls: Calls): number[][] {
  return (strokedShapes(calls)[0]?.shapes ?? []).map((points) => {
    const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)]
    const [left, top] = [Math.min(...xs) + OUT_PX, Math.min(...ys) + OUT_PX]
    return [left, top, Math.max(...xs) - OUT_PX - left, Math.max(...ys) - OUT_PX - top].map((px) => Math.round(px * 100) / 100 || 0)
  })
}
