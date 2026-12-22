import { nextTick, reactive } from 'vue'
import { ownLength, ownPoint } from '../../composables/ui/cssZoom'
import { cellUnder, layerUnder } from '../../domain/sheets'
import { isFrameLayer, type GridPosition } from '../../domain/grid'
import type { CanvasContext, ShellFrameContext } from '../../composables/shell/useAppShell'
import { easeStandard } from '../../rendering/rowMotion'

// It presses the demo editor's own controls and draws through the handlers a press on the Canvas reaches. Applied at
// once (a row pressed further down, reduced motion) it does the same with no ghost and no waits.

/** The run that was playing gives up. */
export class TourStopped extends Error {
  constructor() {
    super('The tour stopped')
  }
}

/** In the editor's box. */
export interface GhostState {
  shown: boolean
  x: number
  y: number
  /** In ms. */
  moveMs: number
  ripples: { id: number; x: number; y: number }[]
  /** While its click is being dispatched: the press is the ghost's, not the beader's. */
  pressing: boolean
}

export function ghostState(): GhostState {
  return reactive({ shown: false, x: 0, y: 0, moveMs: 0, ripples: [], pressing: false })
}

export interface HandDeps {
  root: HTMLElement
  shell: ShellFrameContext
  canvas: CanvasContext
  ghost: GhostState
  /** No ghost, no waits. */
  instant: boolean
  signal: AbortSignal
  /** `--ghost-move` and `--ghost-ripple`, in ms. */
  moveMs: number
  rippleMs: number
  /** `--ghost-pause`, `--ghost-drag` and `--ghost-drag-hold`, in ms, and `--ghost-room`, in px. */
  pauseMs: number
  dragMs: number
  dragHoldMs: number
  roomPx: number
  /** `--hold-duration`, in ms. */
  holdMs: number
}

/** By its test id, or found some other way. */
export type Target = string | (() => Element | null | undefined)

/** For a control its last press is still bringing in. */
const FIND_MS = 3000
/** From bead to bead: quicker than a move between controls. */
const STROKE_MS = 140
/** How far up from a control its Tooltip's trigger may sit. */
const TOOLTIP_DEPTH = 4
/** The quickest hop, and how a hop's time grows with its length, up to `--ghost-move`. */
const HOP_MS = 280
const HOP_MS_PER_PX = 4.8
/** On a control in one the ghost rests `--ghost-pause` before it presses, so the beader sees what is pressed. */
const PANEL = '.app-panel, .color-popover, .margin-sheet, .convert-page__step, .radial-toolbox, [role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"]'
/** Its time grows with its length, within these. */
const SCROLL_MS = { least: 200, most: 450, perPx: 1.2 }
/** How many times the hand follows a control that moved under it before it presses, and how far it may be off it. */
const AIM_TRIES = 4
const AIM_SLACK_PX = 3
/** The most frames the hand waits for a control to stop moving. */
const STEADY_FRAMES = 45
/** In px, for a sticky header to count as stuck. */
const STUCK_SLACK_PX = 2

/** Every step throws `TourStopped` once the run is stopped. */
export function createHand(deps: HandDeps) {
  const { root, ghost, instant, signal } = deps
  let rippleId = 0

  function alive(): void {
    if (signal.aborted) throw new TourStopped()
  }

  /** Only lets the editor render when applied at once. */
  async function wait(ms: number): Promise<void> {
    alive()
    if (instant || ms <= 0) {
      await nextTick()
    } else {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, ms)
        signal.addEventListener('abort', () => (clearTimeout(timer), resolve()), { once: true })
      })
    }
    alive()
  }

  async function frame(): Promise<void> {
    alive()
    await nextTick()
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    alive()
  }

  /** A frame while the ghost plays, so the beader sees each change; applied at once only the render, since a control
   * that needs time to appear is waited for where it is looked for. */
  async function settle(): Promise<void> {
    if (!instant) return frame()
    alive()
    await nextTick()
    alive()
  }

  /** Waits until it is there and enabled: a bar arms itself a moment after a Selection. */
  async function find(target: Target): Promise<HTMLElement> {
    const started = performance.now()
    for (;;) {
      alive()
      const found = typeof target === 'string' ? root.querySelector(`[data-testid="${target}"]`) : target()
      if (found instanceof HTMLElement && found.getAttribute('aria-disabled') !== 'true') return found
      if (performance.now() - started > FIND_MS) throw new Error(`The tour found no ${typeof target === 'string' ? target : 'control'}`)
      await frame()
    }
  }

  /** Vue drops an event stamped no later than its listener was attached, so a press on a dialog's button the moment
   * it appeared was lost. A timer, because the build drops an empty busy loop, and with it the wait. */
  async function pastTheMillisecond(): Promise<void> {
    const found = Date.now()
    do await new Promise<void>((resolve) => setTimeout(resolve, 1))
    while (Date.now() <= found)
    alive()
  }

  /** Over `--ghost-move`, or a short hop quicker, as a hand would. */
  async function moveTo(point: { x: number; y: number }, ms?: number): Promise<void> {
    alive()
    if (instant) return
    // The ghost's layer is laid out in the demo's own px, which the Homepage's zoom draws larger.
    const { x, y } = ownPoint(root, { clientX: point.x, clientY: point.y })
    const distance = Math.hypot(ghost.x - x, ghost.y - y)
    const moving = ghost.shown && distance > 0.5
    ms ??= Math.round(Math.min(deps.moveMs, Math.max(HOP_MS, distance * HOP_MS_PER_PX)))
    ghost.moveMs = ghost.shown ? ms : 0
    ghost.x = x
    ghost.y = y
    ghost.shown = true
    await wait(moving ? ms : 0)
  }

  function middleOf(element: Element): { x: number; y: number } {
    const box = element.getBoundingClientRect()
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
  }

  /** Inside every scroller or clip round it, and the demo's box. */
  function visibleMiddleOf(element: Element): { x: number; y: number } {
    const box = element.getBoundingClientRect()
    let [left, top, right, bottom] = [box.left, box.top, box.right, box.bottom]
    // A menu or picker in the top layer is clipped by none of its ancestors, only by the demo's box the ghost is drawn in.
    let lifted = false
    for (let up = element.parentElement; up; up = up.parentElement) {
      const style = getComputedStyle(up)
      if (up === root || (!lifted && /(auto|scroll|hidden|clip)/.test(style.overflowX + style.overflowY))) {
        const clip = up.getBoundingClientRect()
        ;[left, top, right, bottom] = [Math.max(left, clip.left), Math.max(top, clip.top), Math.min(right, clip.right), Math.min(bottom, clip.bottom)]
        if (!lifted && up !== root) top = belowStuck(up, element, top)
      }
      if (up === root) break
      lifted ||= up.matches(':popover-open')
    }
    return right > left && bottom > top ? { x: (left + right) / 2, y: (top + bottom) / 2 } : middleOf(element)
  }

  /** Past any sticky header stuck across `top` (one not round `element`). */
  function belowStuck(scroller: Element, element: Element, top: number): number {
    for (const header of scroller.querySelectorAll('*')) {
      if (header.contains(element) || getComputedStyle(header).position !== 'sticky') continue
      const edge = header.getBoundingClientRect()
      if (edge.top <= top + STUCK_SLACK_PX && edge.bottom > top) top = edge.bottom
    }
    return top
  }

  /** Above any sticky foot stuck across `bottom` (the converter's Create Project foot). */
  function aboveStuck(scroller: Element, element: Element, bottom: number): number {
    for (const foot of scroller.querySelectorAll('*')) {
      if (foot.contains(element) || getComputedStyle(foot).position !== 'sticky') continue
      const edge = foot.getBoundingClientRect()
      if (edge.bottom >= bottom - STUCK_SLACK_PX && edge.top < bottom) bottom = edge.top
    }
    return bottom
  }

  /** A bar or a panel may still be sliding in. A few frames at most. */
  async function steady(element: Element): Promise<void> {
    if (instant) return
    let last = ''
    for (let frames = 0; frames < STEADY_FRAMES; frames++) {
      const box = element.getBoundingClientRect()
      const now = [box.left, box.top, box.width, box.height].map(Math.round).join()
      if (now === last) return
      last = now
      await frame()
      await frame()
    }
  }

  /** Innermost scroller first, `--ghost-room` clear where there is room: at the top with `at` or when taller than
   * the room, else nearest. Never the page, which turns its sections when it scrolls. */
  async function bringIntoView(element: Element, at: 'start' | 'nearest' = 'nearest'): Promise<void> {
    for (let scroller = element.parentElement; scroller && scroller !== root; scroller = scroller.parentElement) {
      if (scroller.scrollHeight > scroller.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) await scrollToShow(scroller, element, at)
    }
  }

  async function scrollToShow(scroller: Element, element: Element, at: 'start' | 'nearest'): Promise<void> {
    // Twice: a sticky header sticks only once the scroll has passed it, and may then cover the control's top.
    for (let pass = 0; pass < 2; pass++) {
      const room = scroller.getBoundingClientRect()
      const box = root.getBoundingClientRect()
      const top = belowStuck(scroller, element, Math.max(room.top, box.top))
      const bottom = aboveStuck(scroller, element, Math.min(room.bottom, box.bottom))
      const target = element.getBoundingClientRect()
      const margin = Math.min(deps.roomPx, Math.max(0, (bottom - top - target.height) / 2))
      let by = 0
      if (at === 'start' || target.height > bottom - top || target.top < top + margin) by = target.top - (top + margin)
      else if (target.bottom > bottom - margin) by = target.bottom - (bottom - margin)
      const from = scroller.scrollTop
      // Measured on screen, scrolled in the scroller's own px.
      const to = Math.max(0, Math.min(scroller.scrollHeight - scroller.clientHeight, from + ownLength(scroller, by)))
      if (Math.abs(to - from) < 1) return
      if (instant) {
        scroller.scrollTop = to
        continue
      }
      const ms = Math.min(SCROLL_MS.most, Math.max(SCROLL_MS.least, Math.abs(to - from) * SCROLL_MS.perPx))
      const started = performance.now()
      for (let done = 0; done < 1; ) {
        done = Math.min(1, (performance.now() - started) / ms)
        scroller.scrollTop = from + (to - from) * easeStandard(done)
        if (done < 1) await frame()
      }
      await frame()
    }
  }

  /** Rests a moment on a control in a panel; follows it if it moved meanwhile, so what is pressed is always under
   * the ghost. */
  async function aimAt(element: Element, at: 'start' | 'nearest' = 'nearest'): Promise<void> {
    await steady(element)
    await bringIntoView(element, at)
    await steady(element)
    await moveTo(visibleMiddleOf(element))
    if (instant) return
    if (element.closest(PANEL)) await wait(deps.pauseMs)
    for (let tries = 0; tries < AIM_TRIES; tries++) {
      await steady(element)
      const shown = visibleMiddleOf(element)
      const middle = ownPoint(root, { clientX: shown.x, clientY: shown.y })
      if (Math.hypot(middle.x - ghost.x, middle.y - ghost.y) <= AIM_SLACK_PX) return
      await bringIntoView(element, at)
      await moveTo(visibleMiddleOf(element))
    }
  }

  function ripple(): void {
    if (instant) return
    const id = ++rippleId
    ghost.ripples.push({ id, x: ghost.x, y: ghost.y })
    setTimeout(() => {
      const at = ghost.ripples.findIndex((each) => each.id === id)
      if (at >= 0) ghost.ripples.splice(at, 1)
    }, deps.rippleMs)
  }

  async function press(target: Target): Promise<HTMLElement> {
    const element = await find(target)
    await aimAt(element)
    ripple()
    if (instant) await pastTheMillisecond()
    ghost.pressing = true
    try {
      element.click()
    } finally {
      ghost.pressing = false
    }
    await settle()
    return element
  }

  /** `action` takes the place of its click: only a beader may open the device's file picker, so the ghost's picture
   * goes to the same flow the picker would hand it to. */
  async function pressWith(target: Target, action: () => unknown): Promise<void> {
    const element = await find(target)
    await aimAt(element)
    ripple()
    await action()
    await settle()
  }

  /** As a beader's wheel would. */
  async function scroll(target: Target, by: number, ms: number): Promise<void> {
    const element = await find(target)
    if (instant) {
      element.scrollTop += by
      return
    }
    await steady(element)
    await moveTo(visibleMiddleOf(element))
    const steps = Math.max(1, Math.round(ms / 50))
    for (let step = 0; step < steps; step++) {
      element.scrollTop += by / steps
      await wait(ms / steps)
    }
  }

  /** Its Tooltip shows for `ms`. */
  async function hover(target: Target, ms: number, at: 'start' | 'nearest' = 'nearest'): Promise<void> {
    // Applied at once a rest shows nothing, so nothing is waited for.
    if (instant) return alive()
    const element = await find(target)
    await aimAt(element, at)
    // The Tooltip's own element is the control or one of its nearest wrappers.
    const chain: Element[] = []
    for (let up: Element | null = element; up && up !== root && chain.length < TOOLTIP_DEPTH; up = up.parentElement) chain.push(up)
    for (const each of chain) each.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
    await wait(ms)
    for (const each of chain) each.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }))
  }

  /** Once the surface draws. */
  async function beadAt(position: GridPosition): Promise<{ x: number; y: number }> {
    for (let tries = 0; ; tries++) {
      const point = deps.canvas.surfaceProbe.value?.beadOnScreen(position)
      if (point || tries > 30) return point ?? middleOf(root)
      await frame()
    }
  }

  /** Applied at once there is no ghost, so the bead isn't looked for. */
  async function moveToBead(position: GridPosition, ms?: number): Promise<void> {
    alive()
    if (!instant) await moveTo(await beadAt(position), ms)
  }

  /** A Frame lying over a Canvas position answers with its own row and column, whichever Canvas position the tour
   * aims at; a Canvas press names Canvas positions. */
  function namedAs(first: GridPosition): (cell: GridPosition) => GridPosition {
    const project = deps.canvas.activeProject.value
    const layer = project && !first.layer ? layerUnder(project, first) : undefined
    if (!project || !isFrameLayer(layer)) return (cell) => cell
    return (cell) => ({ ...(cellUnder(project, layer, cell) ?? cell), layer })
  }

  /** As a beader's drag does, `ms` from a bead to the next. */
  async function stroke(cells: readonly GridPosition[], ms = STROKE_MS): Promise<void> {
    const [first, ...rest] = cells
    if (!first) return
    const named = namedAs(first)
    await moveToBead(first)
    ripple()
    const pressed = named(first)
    deps.canvas.canvasPointer.onCellPrimaryDown(pressed.row, pressed.column, pressed.layer)
    for (const cell of rest) {
      await moveToBead(cell, ms)
      const moved = named(cell)
      deps.canvas.canvasPointer.onCellPrimaryMove(moved.row, moved.column, moved.layer)
    }
    deps.shell.endStroke()
    await settle()
  }

  /** No ghost move and no wait: what a row lets appear at once rather than draws. */
  function lay(cells: readonly GridPosition[]): void {
    alive()
    const [first, ...rest] = cells
    if (!first) return
    const named = namedAs(first)
    const pressed = named(first)
    deps.canvas.canvasPointer.onCellPrimaryDown(pressed.row, pressed.column, pressed.layer)
    for (const cell of rest) {
      const moved = named(cell)
      deps.canvas.canvasPointer.onCellPrimaryMove(moved.row, moved.column, moved.layer)
    }
    deps.shell.endStroke()
  }

  /** The ghost rests on the first bead, then the Selection grows bead by bead behind it and rests whole a moment, so
   * the beader sees what is selected. */
  async function drag(from: GridPosition, to: GridPosition): Promise<void> {
    const named = namedAs(from)
    await moveToBead(from)
    await wait(deps.pauseMs)
    ripple()
    const pressed = named(from)
    deps.canvas.canvasPointer.onCellPrimaryDown(pressed.row, pressed.column, pressed.layer)
    if (instant) {
      const moved = named(to)
      deps.canvas.canvasPointer.onCellPrimaryMove(moved.row, moved.column, moved.layer)
    } else {
      const steps = Math.max(1, Math.abs(to.row - from.row), Math.abs(to.column - from.column))
      for (let step = 1; step <= steps; step++) {
        const at = { ...to, row: Math.round(from.row + ((to.row - from.row) * step) / steps), column: Math.round(from.column + ((to.column - from.column) * step) / steps) }
        await moveToBead(at, Math.round(deps.dragMs / steps))
        const moved = named(at)
        deps.canvas.canvasPointer.onCellPrimaryMove(moved.row, moved.column, moved.layer)
      }
    }
    deps.shell.endStroke()
    await settle()
    await wait(deps.dragHoldMs)
  }

  async function dragFrame(handle: Target, from: GridPosition, to: GridPosition): Promise<void> {
    const bar = await find(handle)
    await aimAt(bar)
    const start = visibleMiddleOf(bar)
    ripple()
    deps.canvas.frameFlow.press({ kind: 'move' }, from)
    if (!instant) {
      const [a, b] = [await beadAt(from), await beadAt(to)]
      await moveTo({ x: start.x + b.x - a.x, y: start.y + b.y - a.y })
    }
    deps.canvas.frameFlow.drag(to)
    deps.canvas.frameFlow.release()
    await settle()
  }

  /** By a still hold with a finger or the Pencil, its hairline drawn round the ghost until the lift, or by a right
   * click, at once. Applied at once no ring is shown: the row picks through the handlers its items reach. */
  async function openToolbox(position: GridPosition, by: 'hold' | 'click'): Promise<void> {
    if (instant) return alive()
    const ring = deps.canvas.radialToolbox
    await moveToBead(position)
    const at = await beadAt(position)
    await wait(deps.pauseMs)
    ripple()
    if (by === 'hold') {
      ring.hold(at)
      await wait(deps.holdMs)
      ring.hold()
    }
    ring.openAt(at, namedAs(position)(position))
    await settle()
  }

  /** By a press in its hole, an Outside press. */
  async function closeToolbox(): Promise<void> {
    if (instant) return alive()
    const ring = deps.canvas.radialToolbox
    await moveTo(ring.center)
    await wait(deps.pauseMs)
    ripple()
    ring.close()
    await settle()
  }

  function hide(): void {
    ghost.shown = false
  }

  return { instant, wait, frame, find, moveTo, middleOf, press, pressWith, scroll, hover, beadAt, stroke, lay, drag, dragFrame, openToolbox, closeToolbox, hide, canvas: deps.canvas, root }
}

export type Hand = ReturnType<typeof createHand>
