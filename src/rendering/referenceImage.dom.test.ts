import { frameIdIn } from '../testUtils/frameId'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { withColors } from '../domain/canvas'
import { createProject } from '../domain/createProject'
import { canvasOf } from '../domain/layerRecord'
import { weaveOf } from '../domain/layerWeave'
import type { Project } from '../domain/project'
import { canvasBlits, recordingContext } from '../testUtils/recordingContext'
import { withLayers } from '../testUtils/layerFields'
import { PROJECT_THEMES, type BeadShape } from './beadLook'
import { renderProject, type RenderInput } from './projectRenderer'
import { referenceBoxPx, referenceWidthLimits, type DrawnReference } from './referenceImage'
import { spaceOf } from './space'

/** A 3 × 2 Frame laid over the Canvas at row 2, column 2, its first row painted and its second left empty, and a bead on the Canvas. */
function framedProject(): Project {
  const project = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 3, height: 2, unit: 'beads' } })
  const cells = [0, 1, 2].map((column) => ({ row: 0, column, color: '#e63746' }))
  const frame = { ...weaveOf(canvasOf(project)), row: 2, column: 2, rows: 2, columns: 3, beads: withColors({}, cells) }
  return withLayers(project, { beads: withColors({}, [{ row: 0, column: 0, color: '#1a1a1a' }]), frame })
}

const picture = { width: 10, height: 5 } as unknown as CanvasImageSource
const reference: DrawnReference = { image: picture, place: { x: 60, y: 50, width: 100, angle: 90 }, height: 50, opacity: 50 }

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(recordingContext().context as unknown as CanvasRenderingContext2D)
})
afterEach(() => {
  vi.restoreAllMocks()
})

function render(project: Project, extra: { open?: boolean; layer?: RenderInput['layer']; reference?: DrawnReference; theme?: typeof PROJECT_THEMES.light; frameTheme?: typeof PROJECT_THEMES.light } = {}) {
  const { context, calls } = recordingContext()
  const beads: BeadShape[] = []
  renderProject(context, {
    project,
    space: spaceOf(project, extra.open ?? true, frameIdIn(project)),
    region: { x: 0, y: 0, width: 400, height: 400 },
    zoom: 1,
    opaque: true,
    theme: extra.theme,
    frameTheme: extra.frameTheme,
    reference: extra.reference,
    layer: extra.layer,
    drawBead: (_context, bead) => {
      beads.push(bead)
      calls.push({ name: 'bead', args: [bead.color], fillStyle: undefined, strokeStyle: undefined, globalAlpha: 1 })
    },
  })
  return { calls, beads }
}

const isPicture = (call: { name: string; args: unknown[] }) => call.name === 'drawImage' && call.args[0] === picture

describe('the reference image on the Canvas (ReferenceImage card, ticket 0790)', () => {
  it('is drawn over the Canvas\'s Background and its tonal tiles, before every bead, at its opacity and turn (ticket 1008)', () => {
    const { calls } = render(framedProject(), { reference })
    const at = calls.findIndex(isPicture)
    const background = calls.findIndex((call) => call.name === 'fillRect' && call.fillStyle === PROJECT_THEMES.light.canvas)
    const marks = calls.findIndex((call) => call.name === 'fillRect' && typeof call.fillStyle === 'object')
    const firstBead = calls.findIndex((call) => call.name === 'bead')
    expect(background).toBeLessThan(marks)
    expect(marks).toBeLessThan(at)
    expect(at).toBeLessThan(firstBead)
    expect(calls[at]!.globalAlpha).toBe(0.5)
    expect(calls[at]!.args.slice(1)).toEqual([-50, -25, 100, 50])
    expect(calls.slice(0, at).filter((call) => call.name === 'rotate').at(-1)!.args).toEqual([Math.PI / 2])
  })

  it('draws only the kept part of a cropped picture, in the place the part has (ticket 1340)', () => {
    const { calls } = render(framedProject(), { reference: { ...reference, crop: { left: 0.5, top: 0, width: 0.5, height: 1 } } })
    const at = calls.findIndex(isPicture)
    expect(calls[at]!.args.slice(1)).toEqual([5, 0, 5, 5, -25, -25, 50, 50])
    expect(calls.slice(0, at).filter((call) => call.name === 'translate').at(-1)!.args).toEqual([60, 75])
  })

  it('is drawn under high contrast\'s outlines, which stay over it', () => {
    const { calls } = render(framedProject(), { reference, theme: PROJECT_THEMES.contrast, frameTheme: PROJECT_THEMES.contrast })
    const marks = calls.findIndex((call) => call.name === 'fillRect' && typeof call.fillStyle === 'object')
    expect(calls.findIndex(isPicture)).toBeLessThan(marks)
  })

  it('is drawn again over the Frame\'s own Background, cut to the Frame\'s box', () => {
    const { calls } = render(framedProject(), { reference, frameTheme: PROJECT_THEMES.dark })
    expect(calls.filter(isPicture)).toHaveLength(2)
  })

  it('leaves the Frame\'s empty beads to show it through, and draws the painted ones as they are', () => {
    const { beads } = render(framedProject(), { reference, layer: frameIdIn(framedProject()) })
    expect(beads).toHaveLength(3)
    expect(beads.every((bead) => bead.color !== null)).toBe(true)
  })

  it('leaves the tonal tiles as they are with none shown (ticket 1008)', () => {
    // The Canvas's tiles, as with no picture.
    const without = render(framedProject())
    expect(without.beads.filter((bead) => bead.color === null)).toHaveLength(0)
    expect(canvasBlits(without.calls)).toBe(3)
    // With one too: no tile is drawn again.
    expect(canvasBlits(render(framedProject(), { reference }).calls)).toBe(3)
  })

  it('is never drawn where none is handed in, nor in the Frame on its own', () => {
    expect(render(framedProject()).calls.some(isPicture)).toBe(false)
    expect(render(framedProject(), { reference, open: false }).calls.some(isPicture)).toBe(false)
  })
})

describe('the reference image over the beads (ticket 1009)', () => {
  const over: DrawnReference = { ...reference, over: true }

  it('is drawn once, after every bead and the Frame, at its opacity and turn', () => {
    const { calls } = render(framedProject(), { reference: over, frameTheme: PROJECT_THEMES.dark })
    expect(calls.filter(isPicture)).toHaveLength(1)
    const at = calls.findIndex(isPicture)
    const last = (found: (call: (typeof calls)[number]) => boolean) => calls.map(found).lastIndexOf(true)
    expect(at).toBeGreaterThan(last((call) => call.name === 'bead'))
    expect(at).toBeGreaterThan(last((call) => call.name === 'drawImage' && call.args[0] !== picture))
    expect(calls[at]!.globalAlpha).toBe(0.5)
    expect(calls[at]!.args.slice(1)).toEqual([-50, -25, 100, 50])
  })

  it('keeps the beads under it as they look under the picture', () => {
    expect(render(framedProject(), { reference: over }).beads).toEqual(render(framedProject(), { reference }).beads)
  })
})

describe('the Canvas\'s box a new picture is fitted inside', () => {
  it('takes in the Canvas\'s beads and the Frame', () => {
    // A cube bead is 20 grid px: the Canvas bead at row 0, column 0 and the Frame to row 3, column 4.
    expect(referenceBoxPx(framedProject(), undefined, frameIdIn(framedProject()))).toEqual({ x: 0, y: 0, width: 100, height: 80 })
  })

  it('is the part in view on an empty Canvas without a Frame', () => {
    const empty = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm' })
    expect(referenceBoxPx(empty, { row: 1, column: 2, rows: 3, columns: 4 }, frameIdIn(empty))).toEqual({ x: 40, y: 20, width: 80, height: 60 })
  })

  it('lets the picture be no narrower than 4 beads and no wider than ten times the box', () => {
    expect(referenceWidthLimits(framedProject(), { x: 0, y: 0, width: 100, height: 80 })).toEqual({ min: 80, max: 1000 })
  })
})
