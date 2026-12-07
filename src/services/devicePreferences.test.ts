import { describe, expect, it } from 'vitest'
import { FIRST_CONVERT_CHOICES } from '../domain/convertChoices'
import { createDevicePreferences, PREFERENCES, type PreferenceName, type PreferenceStorage } from './devicePreferences'

function memory(initial: Record<string, string> = {}): PreferenceStorage & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  }
}

const blocked: PreferenceStorage = {
  getItem: () => { throw new Error('blocked') },
  setItem: () => { throw new Error('blocked') },
  removeItem: () => { throw new Error('blocked') },
}

/** Each preference: its long-standing key, a saved value that must still read, one that is not valid, and what it is by default. */
const CASES = [
  { name: 'projectSort', key: 'openbeads:project-sort', saved: 'size', read: 'size', other: 'name', stored: 'name', invalid: 'biggest', fallback: 'edited' },
  { name: 'rulers', key: 'openbeads:rulers', saved: 'on', read: true, other: true, stored: 'on', invalid: 'yes', fallback: false },
  { name: 'canvasBackground', key: 'openbeads:canvas-background-3', saved: '3', read: 3, other: 2, stored: '2', invalid: '4', fallback: 1 },
  { name: 'canvasBackground', key: 'openbeads:canvas-background-3', saved: 'custom', read: 'custom', other: 'custom', stored: 'custom', invalid: 'mine', fallback: 1 },
  { name: 'canvasCustomColor', key: 'openbeads:canvas-custom-color', saved: '#7A2E8C', read: '#7a2e8c', other: '#14213d', stored: '#14213d', invalid: 'purple', fallback: undefined },
  { name: 'marginColor', key: 'openbeads:margin-color-2', saved: '2', read: 2, other: 'auto', stored: 'auto', invalid: '4', fallback: 'auto' },
  { name: 'marginColor', key: 'openbeads:margin-color-2', saved: 'custom', read: 'custom', other: 3, stored: '3', invalid: 'mine', fallback: 'auto' },
  { name: 'marginCustomColor', key: 'openbeads:margin-custom-color', saved: '#7A2E8C', read: '#7a2e8c', other: '#14213d', stored: '#14213d', invalid: 'purple', fallback: undefined },
  { name: 'marginTitleBlock', key: 'openbeads:margin-title-block', saved: 'off', read: false, other: false, stored: 'off', invalid: null, fallback: true },
  { name: 'inputMode', key: 'openbeads:input-mode', saved: 'pen', read: 'pen', other: 'mouse', stored: 'mouse', invalid: 'finger', fallback: undefined },
  { name: 'handedness', key: 'openbeads:handedness', saved: 'left', read: 'left', other: 'left', stored: 'left', invalid: 'both', fallback: 'right' },
  { name: 'penSeen', key: 'openbeads:pen-seen', saved: 'yes', read: true, other: true, stored: 'yes', invalid: 'no', fallback: false },
  { name: 'theme', key: 'openbeads:theme', saved: 'contrast', read: 'contrast', other: 'dark', stored: 'dark', invalid: 'sepia', fallback: 'device' },
  { name: 'toolPillPosition', key: 'openbeads:tool-pill-position', saved: 'left', read: 'left', other: 'right', stored: 'right', invalid: 'middle', fallback: 'bottom' },
  { name: 'printCover', key: 'openbeads:print-cover', saved: 'off', read: false, other: false, stored: 'off', invalid: null, fallback: true },
  { name: 'printBlackAndWhite', key: 'openbeads:print-black-and-white', saved: 'on', read: true, other: true, stored: 'on', invalid: 'yes', fallback: false },
  { name: 'printEmptyGrid', key: 'openbeads:print-empty-grid', saved: 'on', read: true, other: true, stored: 'on', invalid: 'yes', fallback: false },
  { name: 'printChartBorder', key: 'openbeads:print-chart-border', saved: 'off', read: false, other: false, stored: 'off', invalid: null, fallback: true },
  { name: 'printLargeBeads', key: 'openbeads:print-large-beads', saved: 'on', read: true, other: true, stored: 'on', invalid: 'yes', fallback: false },
  { name: 'printRowByRow', key: 'openbeads:print-row-by-row', saved: 'on', read: true, other: true, stored: 'on', invalid: 'yes', fallback: false },
  { name: 'locale', key: 'openbeads:locale', saved: 'ru', read: 'ru', other: 'en', stored: 'en', invalid: 'fr', fallback: 'en' },
] as const satisfies readonly { name: PreferenceName; [k: string]: unknown }[]

describe.each(CASES)('the $name preference', ({ name, key, saved, read, other, stored, invalid, fallback }) => {
  it('keeps its long-standing storage key', () => {
    expect(PREFERENCES[name].key).toBe(key)
  })

  it('is its default when nothing is saved', () => {
    expect(createDevicePreferences(memory()).get(name).value).toEqual(fallback)
  })

  it('reads what an earlier visit saved under the old key', () => {
    expect(createDevicePreferences(memory({ [key]: saved })).get(name).value).toEqual(read)
  })

  it('is its default when the saved value is not valid', () => {
    if (invalid === null) return // anything but "off" means on, so there is no invalid value
    expect(createDevicePreferences(memory({ [key]: invalid })).get(name).value).toEqual(fallback)
  })

  it('is its default, without crashing, when storage throws', () => {
    const preferences = createDevicePreferences(blocked)
    expect(preferences.get(name).value).toEqual(fallback)
    expect(() => {
      // @ts-expect-error the table holds a valid value for each name; the union is too wide for the setter
      preferences.get(name).value = other
    }).not.toThrow()
    expect(preferences.get(name).value).toEqual(other)
  })

  it('saves on change, in the stored format', () => {
    const storage = memory()
    const preference = createDevicePreferences(storage).get(name)
    // @ts-expect-error see above
    preference.value = other
    expect(storage.data.get(key)).toBe(stored)
    expect(createDevicePreferences(storage).get(name).value).toEqual(other)
  })
})

describe('the paint color preference', () => {
  it('reads a valid color, drops an invalid one, and is forgotten when cleared', () => {
    const storage = memory({ 'openbeads:paint-color': '#ABCDEF' })
    const paint = createDevicePreferences(storage).get('paintColor')
    expect(paint.value).toBe('#abcdef')
    paint.value = undefined
    expect(storage.data.has('openbeads:paint-color')).toBe(false)
    expect(createDevicePreferences(memory({ 'openbeads:paint-color': 'red' })).get('paintColor').value).toBeUndefined()
  })
})

describe('the recent colors preference (ticket 439)', () => {
  it('reads only valid colours, newest first, at most eight', () => {
    const saved = '#111111,red,#222222,#333333,#444444,#555555,#666666,#777777,#888888,#999999'
    expect(createDevicePreferences(memory({ 'openbeads:recent-colors': saved })).get('recentColors').value).toEqual([
      '#111111', '#222222', '#333333', '#444444', '#555555', '#666666', '#777777', '#888888',
    ])
  })

  it('is forgotten when emptied, and saved as a comma list otherwise', () => {
    const storage = memory()
    const recents = createDevicePreferences(storage).get('recentColors')
    recents.value = ['#111111', '#222222']
    expect(storage.data.get('openbeads:recent-colors')).toBe('#111111,#222222')
    recents.value = []
    expect(storage.data.has('openbeads:recent-colors')).toBe(false)
  })
})

describe('the converter’s remembered choices (ticket 0893)', () => {
  it('open on Miyuki Delica 11/0 in peyote until something is converted, and keep what Create Project saved', () => {
    const storage = memory()
    const choices = createDevicePreferences(storage).get('convertChoices')
    expect(choices.value).toEqual(FIRST_CONVERT_CHOICES)
    choices.value = { beadId: 'toho/round/11-0', technique: 'loom', techniqueSettings: {}, source: 'exact' }
    expect(createDevicePreferences(storage).get('convertChoices').value).toEqual(choices.value)
  })
})

describe('Preferences retired', () => {
  it.each([
    ['My beads (ticket 1090)', 'openbeads:my-beads', '{"miyuki-delica":["DB723"]}'],
    ['Lifted pieces (ticket 1174)', 'openbeads:lifted-pieces', 'off'],
  ])('drops what a device still holds of %s', (_name, key, value) => {
    const storage = memory()
    storage.setItem(key, value)
    createDevicePreferences(storage)
    expect(storage.data.has(key)).toBe(false)
  })
})

describe('the device preferences', () => {
  it('hands every reader of a preference the same value', () => {
    const preferences = createDevicePreferences(memory())
    preferences.get('rulers').value = true
    expect(preferences.get('rulers').value).toBe(true)
  })

  it('keeps Rulers off on a device that switched them off while they were on by default (ticket 0921)', () => {
    expect(createDevicePreferences(memory({ 'openbeads:rulers': 'off' })).get('rulers').value).toBe(false)
  })

  it('forgets the saved theme for Match device', () => {
    const storage = memory({ 'openbeads:theme': 'dark' })
    createDevicePreferences(storage).get('theme').value = 'device'
    expect(storage.data.has('openbeads:theme')).toBe(false)
  })

  it('forgets the saved Tool pill edge when it is moved back to the bottom', () => {
    const storage = memory({ 'openbeads:tool-pill-position': 'right' })
    createDevicePreferences(storage).get('toolPillPosition').value = 'bottom'
    expect(storage.data.has('openbeads:tool-pill-position')).toBe(false)
  })
})

describe('the canvas background preference, from the first list (ticket 554)', () => {
  const earlier = 'openbeads:canvas-background'

  it.each([
    ['dark', '6', 1],
    ['dark', '4', 1],
    ['dark', '3', 2],
    ['light', '2', 2],
    ['light', '4', 1],
    ['light', '3', 1],
  ] as const)('reads a %s choice %s as %i, moved by name and then to its nearest kept one, and keeps it under the new key', (theme, saved, moved) => {
    const storage = memory({ 'openbeads:theme': theme, [earlier]: saved })
    expect(createDevicePreferences(storage).get('canvasBackground').value).toBe(moved)
    expect(storage.data.get('openbeads:canvas-background-3')).toBe(String(moved))
    expect(storage.data.get(earlier)).toBe(saved)
  })

  it('prefers the newer keys once there are any', () => {
    const storage = memory({ [earlier]: '6', 'openbeads:canvas-background-2': '5', 'openbeads:theme': 'dark' })
    expect(createDevicePreferences(storage).get('canvasBackground').value).toBe(3)
  })
})

describe.each([
  { name: 'canvasBackground', earlier: 'openbeads:canvas-background-2', key: 'openbeads:canvas-background-3', kept: 'custom' },
  { name: 'marginColor', earlier: 'openbeads:margin-color', key: 'openbeads:margin-color-2', kept: 'auto' },
] as const)('the $name preference, from the list of five (ticket 1000)', ({ name, earlier, key, kept }) => {
  it.each([
    ['1', 1],
    ['2', 2],
    ['3', 2],
    ['4', 1],
    ['5', 3],
  ] as const)('reads a stored %s as %i, in either theme, and keeps it under the new key', (saved, moved) => {
    for (const theme of ['light', 'dark']) {
      const storage = memory({ 'openbeads:theme': theme, [earlier]: saved })
      expect(createDevicePreferences(storage).get(name).value).toBe(moved)
      expect(storage.data.get(key)).toBe(String(moved))
      expect(storage.data.get(earlier)).toBe(saved)
    }
  })

  it('moves a choice once: opened again, the moved one is read as it is, not moved again', () => {
    const storage = memory({ [earlier]: '5' })
    expect(createDevicePreferences(storage).get(name).value).toBe(3)
    storage.data.delete(earlier)
    expect(createDevicePreferences(storage).get(name).value).toBe(3)
  })

  it.each(['custom', kept])('keeps a stored %s as it is', (saved) => {
    expect(createDevicePreferences(memory({ [earlier]: saved })).get(name).value).toBe(saved)
  })
})
