import type { InjectionKey } from 'vue'

export interface PanelContext {
  /** A panel item that opens something else (a dialog, a sheet) calls it first. */
  close: () => void
  /** Under the panel's `subTitle` when no title; the opener's row keeps focus to return to. A level may carry its
   * own crumb at the header's right, and name its opener by test id. */
  openSub: (title?: string, level?: { meta?: string; opener?: string }) => void
}

export const PANEL_CONTEXT: InjectionKey<PanelContext> = Symbol('panelContext')
