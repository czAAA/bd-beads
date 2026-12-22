import { onBeforeUnmount, onMounted } from 'vue'
import { inScope, useShellScope } from '../ui/shellScope'

/** `matches` picks the keydown, `guard` can withhold it, `allowWhileTyping` opts out of suppression in form fields
 * (like Escape). */
export interface KeyboardShortcut {
  matches: (event: KeyboardEvent) => boolean
  guard?: () => boolean
  allowWhileTyping?: boolean
  action: (event: KeyboardEvent) => void
}

export function isTypingInFormField(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
  )
}

// Fires the first entry whose `matches` and `guard` pass; on the window, whatever has focus. Shortcuts without
// `allowWhileTyping` are suppressed in form fields, leaving e.g. native text-undo to the field. A boxed shell takes
// only the keys pressed while the focus is in its box.
export function useKeyboardShortcuts(shortcuts: KeyboardShortcut[]) {
  const scope = useShellScope()
  function onKeyDown(event: KeyboardEvent) {
    if (!inScope(scope, event.target)) return
    for (const shortcut of shortcuts) {
      if (!shortcut.matches(event)) {
        continue
      }
      if (shortcut.guard && !shortcut.guard()) {
        continue
      }
      if (!shortcut.allowWhileTyping && isTypingInFormField(event.target)) {
        continue
      }

      shortcut.action(event)
      return
    }
  }

  onMounted(() => window.addEventListener('keydown', onKeyDown))
  onBeforeUnmount(() => window.removeEventListener('keydown', onKeyDown))
}
