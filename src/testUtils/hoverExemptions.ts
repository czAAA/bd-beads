import type { InfoPopover } from './hoverSource'

/** Each entry needs a written reason a reviewer would accept; delete it when moot. */

/** As `file|what`. None left: hover text is the shared Tooltip's (ADR 0035). */
export const NATIVE_TITLES: Record<string, string> = {}

// Info popovers opened by click or focus, with their own `role="tooltip"`: the hover text check needs them listed here
// and seen open. A new one fails the source guard.
export const INFO_POPOVERS: InfoPopover[] = []

/** By name, each with the reason a reviewer would accept. */
export const NOT_MOUNTED: Record<string, string> = {
  AppShell: 'the whole app: it only places the parts that are tried one by one',
}
