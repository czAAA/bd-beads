import type { DrawingContext } from '../rendering/beadLook'

/** A 2D context stand-in that writes down every drawing call with the fill and stroke colors and opacity in force (jsdom has
 * none). */
export function recordingContext() {
  const calls: { name: string; args: unknown[]; fillStyle: unknown; strokeStyle: unknown; globalAlpha: number }[] = []
  const state = { fillStyle: '#000000' as unknown, strokeStyle: '#000000' as unknown, globalAlpha: 1 }
  const stack: (typeof state)[] = []
  const record =
    (name: string) =>
    (...args: unknown[]) => {
      calls.push({ name, args, fillStyle: state.fillStyle, strokeStyle: state.strokeStyle, globalAlpha: state.globalAlpha })
    }

  // Node and jsdom have no Path2D: a stand-in writes a path's rounded rectangles down with the draw's.
  class RecordedPath2D {
    roundRect = record('roundRect')
    addPath = record('addPath')
    // A round piece's inner corners (ticket 1010): drawn by hand, so their points are written down too.
    moveTo = record('pathMoveTo')
    lineTo = record('pathLineTo')
    arc = record('pathArc')
    arcTo = record('pathArcTo')
    closePath = record('pathClose')
  }
  Object.assign(globalThis, { Path2D: RecordedPath2D })

  const context = {
    save: () => stack.push({ ...state }),
    restore: () => Object.assign(state, stack.pop()),
    setTransform: record('setTransform'),
    // Where a turned bead is drawn (ticket 1004): the stand-in keeps no transform, so every one is the identity.
    getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
    clearRect: record('clearRect'),
    fillRect: record('fillRect'),
    beginPath: record('beginPath'),
    rect: record('rect'),
    clip: record('clip'),
    moveTo: record('moveTo'),
    lineTo: record('lineTo'),
    arcTo: record('arcTo'),
    arc: record('arc'),
    fillText: record('fillText'),
    translate: record('translate'),
    scale: record('scale'),
    rotate: record('rotate'),
    transform: record('transform'),
    stroke: record('stroke'),
    setLineDash: record('setLineDash'),
    font: '',
    textAlign: 'start',
    textBaseline: 'alphabetic',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    roundRect: record('roundRect'),
    drawImage: record('drawImage'),
    // A draft image's pixels (ticket 0676): made blank, and put back with the call written down.
    createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
    putImageData: record('putImageData'),
    createPattern: (...args: unknown[]) => {
      const pattern = { setTransform: () => {} }
      record('createPattern')(...args)
      return pattern
    },
    // The satin light's gradient (ticket 1003): its stops written down with it.
    createRadialGradient: (...args: unknown[]) => {
      const stops: [number, string][] = []
      record('createRadialGradient')(...args, stops)
      return { stops, addColorStop: (at: number, color: string) => stops.push([at, color]) }
    },
    imageSmoothingEnabled: true,
    closePath: record('closePath'),
    fill: record('fill'),
    get fillStyle() {
      return state.fillStyle
    },
    set fillStyle(value: unknown) {
      state.fillStyle = value
    },
    get strokeStyle() {
      return state.strokeStyle
    },
    set strokeStyle(value: unknown) {
      state.strokeStyle = value
    },
    get globalAlpha() {
      return state.globalAlpha
    },
    set globalAlpha(value: number) {
      state.globalAlpha = value
    },
  } as unknown as DrawingContext

  return { context, calls, named: (name: string) => calls.filter((call) => call.name === name) }
}

/** A recording context that also writes down each fill cast with a shadow: its color, blur, fall, how far it is cast
 * across and how many shapes it was cast from (rounded rectangles, or straight-edged loops). A restore puts the shadow
 * off, as the canvas's own does here. */
export function shadowRecording() {
  const recording = recordingContext()
  const target = recording.context as unknown as Record<string, unknown>
  const none = { shadowColor: 'rgba(0, 0, 0, 0)', shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0 }
  Object.assign(target, none)
  const shadows: { color: unknown; blur: number; down: number; aside: number; shapes: number }[] = []
  const context = new Proxy(target, {
    get: (own, key) => {
      if (key === 'fill') {
        return (...args: unknown[]) => {
          if ((own.shadowBlur as number) > 0) {
            const begin = recording.calls.map((call) => call.name).lastIndexOf('beginPath')
            const shapes = recording.calls.slice(begin).filter((call) => call.name === 'roundRect' || call.name === 'closePath').length
            shadows.push({ color: own.shadowColor, blur: own.shadowBlur as number, down: own.shadowOffsetY as number, aside: own.shadowOffsetX as number, shapes })
          }
          ;(own.fill as (...args: unknown[]) => void)(...args)
        }
      }
      if (key === 'restore') return () => ((own.restore as () => void)(), Object.assign(own, none))
      return Reflect.get(own, key)
    },
  }) as unknown as DrawingContext
  return { ...recording, context, shadows }
}

/** How many recorded blits lay down a bitmap made on a canvas: the Frame's tonal tiles (ticket 1001) where the beads
 * themselves are recorded by a stand-in drawer. */
export function canvasBlits(calls: readonly { name: string; args: unknown[] }[]): number {
  return calls.filter(({ name, args: [image] }) => name === 'drawImage' && image instanceof HTMLCanvasElement).length
}
