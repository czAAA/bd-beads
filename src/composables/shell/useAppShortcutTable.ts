import { CONTROLS, chordMatches, type ControlAction, type ControlDeps } from './controlRegistry'
import { useKeyboardShortcuts, type KeyboardShortcut } from './useKeyboardShortcuts'

export type AppShortcutTableDeps = ControlDeps

/** Enter on a focused button of a Frame's Row progress strip, on its needle or in its line of facts presses it, and must
 * not move the row pointer as well. */
function isFocusedOnFrameButton(event: KeyboardEvent): boolean {
  const target = event.target
  return (
    target instanceof HTMLElement &&
    target.tagName === 'BUTTON' &&
    target.closest('.row-progress, .row-needle, .margin-top-facts') !== null
  )
}

/** Built from the control registry (ADR 0035). Deps are lazy. */
export function useAppShortcutTable(deps: AppShortcutTableDeps) {
  function noModalOpen(): boolean {
    return !deps.hasOpenLayer() && !deps.anyDialogOpen()
  }

  function toShortcut(control: ControlAction): KeyboardShortcut {
    const modals = control.modals ?? 'block'
    const givesWay = (event: KeyboardEvent) => !!control.givesWayToFocusedButton && isFocusedOnFrameButton(event)
    const isRepeatOfHeldKey = (event: KeyboardEvent) => !!control.actsOnce && event.repeat
    return {
      // A focused button gives way to its native press, except for a held key's repeats, which that press must not
      // take either.
      matches: (event) =>
        control.chords.some((chord) => chordMatches(chord, event)) && (!givesWay(event) || isRepeatOfHeldKey(event)),
      guard: () => (modals !== 'block' || noModalOpen()) && (!control.needsProject || !!deps.activeProject()),
      allowWhileTyping: control.allowWhileTyping,
      action: (event) => {
        if (isRepeatOfHeldKey(event)) {
          if (givesWay(event)) event.preventDefault()
          return
        }
        if (control.preventDefault) event.preventDefault()
        // Claimed from the browser everywhere (Canvas zoom, ADR 0034), but only run when nothing is open.
        if (modals === 'claim' && !noModalOpen()) return
        control.run?.(deps, event)
      },
    }
  }

  useKeyboardShortcuts(CONTROLS.filter((control) => control.chords.length > 0).map(toShortcut))
}
