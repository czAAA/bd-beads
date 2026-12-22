import { computed, onBeforeUnmount, onMounted } from 'vue'
import { DEFAULT_INPUT_MODE, type Handedness, type InputMode } from '../../domain/inputMode'
import type { DevicePreferences } from '../../services/devicePreferences'

// A browser can't tell a pen exists until it touches the screen, so the Menu's Input row appears only once a pen event
// is seen (kept on the device); the first pen switches to Pen mode unless the person already chose a mode.
export function usePenInputMode(preferences: DevicePreferences) {
  const chosen = preferences.get('inputMode')
  const penSeen = preferences.get('penSeen')
  const handedness = preferences.get('handedness')

  const inputMode = computed<InputMode>(() => chosen.value ?? (penSeen.value ? 'pen' : DEFAULT_INPUT_MODE))
  const setInputMode = (mode: InputMode) => void (chosen.value = mode)
  /** Until a pen is seen every pointer draws, so the stroke that reveals the toggle still draws. */
  const surfaceInputMode = computed(() => (penSeen.value ? inputMode.value : undefined))

  const setHandedness = (hand: Handedness) => void (handedness.value = hand)

  function onPointer(event: PointerEvent): void {
    if (event.pointerType === 'pen' && !penSeen.value) penSeen.value = true
  }
  onMounted(() => {
    window.addEventListener('pointerdown', onPointer, true)
    window.addEventListener('pointermove', onPointer, true)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('pointerdown', onPointer, true)
    window.removeEventListener('pointermove', onPointer, true)
  })

  return { inputMode, inputModeAvailable: penSeen, setInputMode, surfaceInputMode, handedness, setHandedness }
}
