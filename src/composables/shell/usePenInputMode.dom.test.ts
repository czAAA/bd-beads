import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { defineComponent } from 'vue'
import { createDevicePreferences, type DevicePreferences } from '../../services/devicePreferences'
import { usePenInputMode } from './usePenInputMode'

const mounted: { unmount: () => void }[] = []
let preferences: DevicePreferences

beforeEach(() => {
  localStorage.clear()
  preferences = createDevicePreferences(localStorage)
})
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
})

/** The shell on this device, opened. */
function visit() {
  let mode!: ReturnType<typeof usePenInputMode>
  const wrapper = mount(defineComponent({
    setup() {
      mode = usePenInputMode(preferences)
      return () => null
    },
  }))
  mounted.push(wrapper)
  return { ...mode, wrapper }
}

const pointer = (type: string, pointerType: string) => window.dispatchEvent(new PointerEvent(type, { pointerType }))

describe('usePenInputMode (tickets 325, 326, 443)', () => {
  it('offers no choice and lets every pointer draw until a pen is seen, whatever a finger and a mouse do', () => {
    const { inputModeAvailable, surfaceInputMode } = visit()
    pointer('pointerdown', 'touch')
    pointer('pointermove', 'mouse')
    expect(inputModeAvailable.value).toBe(false)
    expect(surfaceInputMode.value).toBeUndefined()
  })

  it.each(['pointerdown', 'pointermove'])('turns to Pen mode at the first pen heard on %s, and on the next visit too', (type) => {
    const first = visit()
    pointer(type, 'pen')
    expect([first.inputModeAvailable.value, first.inputMode.value, first.surfaceInputMode.value]).toEqual([true, 'pen', 'pen'])
    first.wrapper.unmount()

    expect(visit().surfaceInputMode.value).toBe('pen')
  })

  it('leaves the mode the person chose as it is when a pen comes', () => {
    const { setInputMode, inputMode, surfaceInputMode } = visit()
    setInputMode('mouse')
    pointer('pointerdown', 'pen')
    expect([inputMode.value, surfaceInputMode.value]).toEqual(['mouse', 'mouse'])
  })

  it('keeps the hand the person draws with', () => {
    const { setHandedness, handedness } = visit()
    expect(handedness.value).toBe('right')
    setHandedness('left')
    expect(visit().handedness.value).toBe('left')
  })

  it('hears no pen once its shell is gone', () => {
    const { wrapper, inputModeAvailable } = visit()
    wrapper.unmount()
    pointer('pointerdown', 'pen')
    pointer('pointermove', 'pen')
    expect(inputModeAvailable.value).toBe(false)
  })
})
