import { describe, expect, it } from 'vitest'
import { createDevicePreferences, type PreferenceStorage } from './devicePreferences'
import { keepPreviewsAsked, previewFeatureOn } from './previewFeatures'

/** A page at `href`, with a device's storage that lasts across its pages. */
function pages() {
  const data = new Map<string, string>()
  const storage: PreferenceStorage = { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value), removeItem: (key) => void data.delete(key) }
  return {
    data,
    open(href: string) {
      const page = { location: new URL(href), preferences: createDevicePreferences(storage) }
      keepPreviewsAsked(page)
      return previewFeatureOn('academy', page)
    },
  }
}

describe('the preview toggle on a device (ticket 1392)', () => {
  it('shows the Academy on openbeads.com only once an address asked for it, on every page after, until turned off', () => {
    const device = pages()
    expect(device.open('https://openbeads.com/academy/')).toBe(false)
    expect(device.open('https://openbeads.com/app/?preview=academy')).toBe(true)
    expect(device.data.get('openbeads:previews')).toBe('academy')
    expect(device.open('https://openbeads.com/ru/academy/')).toBe(true)
    expect(device.open('https://openbeads.com/?preview=off')).toBe(false)
    expect(device.open('https://openbeads.com/academy/')).toBe(false)
    expect(device.data.has('openbeads:previews')).toBe(false)
  })

  it('shows it on dev, a local build and the tailnet with nothing asked', () => {
    for (const href of ['https://dev.openbeads.com/academy/', 'http://localhost:5173/academy/', 'https://studio.tail1234.ts.net:5180/academy/']) {
      expect(pages().open(href), href).toBe(true)
    }
  })
})
