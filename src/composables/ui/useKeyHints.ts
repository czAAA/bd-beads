import { computed, ref, type ComputedRef } from 'vue'
import { useDevicePreferences } from '../../services/devicePreferences'
import { chordLine, keyParts, MOD_KEY, type Keyboard } from '../../domain/chord'

/** A device with a mouse or trackpad that can hover is likely to have a keyboard too. */
const KEYBOARD_LIKELY_QUERY = '(any-pointer: fine) and (any-hover: hover)'
/** A phone or an iPad: a Pencil or a trackpad beside it doesn't make a keyboard. */
const TOUCH_QUERY = '(pointer: coarse)'

/** A soft keyboard types characters but has none of these. */
const REAL_KEYS = new Set(['Tab', 'Escape', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])

const pointerLikely = ref(false)
const touchFirst = ref(false)
/** For the session, never saved; a later touch does not undo it. */
const keyboardSeen = ref(false)
let watching = false
let stopWatchingPointer: (() => void) | undefined

/** Returns how to let go of the query. */
function follow(query: string, target: typeof pointerLikely): () => void {
  const list = window.matchMedia(query)
  const update = () => (target.value = list.matches)
  update()
  list.addEventListener('change', update)
  return () => list.removeEventListener('change', update)
}

/** A second call lets go of the first queries. */
function watchPointer() {
  stopWatchingPointer?.()
  stopWatchingPointer = undefined
  if (typeof window.matchMedia !== 'function') return
  const stops = [follow(KEYBOARD_LIKELY_QUERY, pointerLikely), follow(TOUCH_QUERY, touchFirst)]
  stopWatchingPointer = () => stops.forEach((stop) => stop())
}

function watchDevice() {
  if (watching || typeof window === 'undefined') return
  watching = true
  watchPointer()
  window.addEventListener(
    'keydown',
    (event) => {
      if (REAL_KEYS.has(event.key) || event.ctrlKey || event.metaKey) keyboardSeen.value = true
    },
    true,
  )
}

/** @internal A reset hook for tests, which share one page. */
export function resetKeyHintsDevice() {
  keyboardSeen.value = false
  if (watching) watchPointer()
}

// Auto until the person flips the switch in Keyboard shortcuts: shown with a hovering fine pointer on a device not led
// by touch, or once a real key has been seen. The first flip keeps an explicit on/off on this device.
export function useKeyHints(): { shown: ComputedRef<boolean>; setShown: (on: boolean) => void } {
  watchDevice()
  const choice = useDevicePreferences().get('keyHints')
  const shown = computed(() => choice.value ?? (keyboardSeen.value || (pointerLikely.value && !touchFirst.value)))
  return {
    shown,
    setShown: (on) => {
      choice.value = on
    },
  }
}

export function deviceKeyboard(): Keyboard {
  const apple = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent || navigator.platform || '')
  return apple ? 'apple' : 'other'
}

export type HelpDevice = 'touch' | Keyboard

/** Touch while the main pointer is a finger and the key chips are hidden, so a help line names keys exactly when the
 * chips show them. */
export function useHelpDevice(): {
  device: ComputedRef<HelpDevice>
  /** "⌘V" on an Apple device, "Ctrl+V" elsewhere; "⌘" or "Ctrl" alone. */
  modKey: (key?: string) => string
} {
  const { shown } = useKeyHints()
  const keyboard = deviceKeyboard()
  const device = computed<HelpDevice>(() => (touchFirst.value && !shown.value ? 'touch' : keyboard))
  return { device, modKey: (key = '') => chordLine(keyParts([MOD_KEY, key].filter(Boolean), keyboard)) }
}
