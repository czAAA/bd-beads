import { hasInjectionContext, inject, provide, type InjectionKey } from 'vue'
import { ownPoint } from './cssZoom'

/** The editor fills the whole page; the Homepage's What's inside holds a second shell in a box of its own, which
 * takes keys and presses only inside that box and keeps its overlays in it, so the page around it works as before. */
export interface ShellScope {
  /** None for the whole page. */
  root: () => HTMLElement | null | undefined
  /** A selector. */
  teleportTo: string
  /** Whether something in the box is the page's own, not the shell's: a press or key on it is none of the shell's
   * business, nor a press outside its overlays. */
  pagesOwn?: (target: Element) => boolean
}

/** In screen coordinates. */
export interface ScopeRoom {
  left: number
  top: number
  right: number
  bottom: number
}

export const PAGE_SCOPE: ShellScope = { root: () => undefined, teleportTo: '.app-shell' }

const shellScopeKey: InjectionKey<ShellScope> = Symbol('shellScope')

export function provideShellScope(scope: ShellScope): void {
  provide(shellScopeKey, scope)
}

export function useShellScope(): ShellScope {
  return (hasInjectionContext() ? inject(shellScopeKey, undefined) : undefined) ?? PAGE_SCOPE
}

/** Anywhere for the whole page, inside its box for a boxed one but for what in it is the page's own. */
export function inScope(scope: ShellScope, target: EventTarget | null): boolean {
  const root = scope.root()
  if (!root) return true
  return target instanceof Node && root.contains(target) && !(target instanceof Element && scope.pagesOwn?.(target))
}

export function scopeRoom(scope: ShellScope): ScopeRoom {
  const box = scope.root()?.getBoundingClientRect()
  return box ? { left: box.left, top: box.top, right: box.right, bottom: box.bottom } : { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight }
}

/** Where a point of the screen (client px) is for a `fixed` part of the shell, in the px its `left` and `top` take:
 * from the window's corner, or from a boxed shell's box, in the box's own px. */
export function fixedPointIn(scope: ShellScope, point: { x: number; y: number }): { x: number; y: number } {
  const root = scope.root()
  return root ? ownPoint(root, { clientX: point.x, clientY: point.y }) : point
}
