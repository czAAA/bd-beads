import { previewOn, previewsAsked, type PreviewFeature } from '../domain/previewFeatures'
import { browserDevicePreferences, type DevicePreferences } from './devicePreferences'

interface PreviewPage {
  location: Pick<Location, 'hostname' | 'search'>
  preferences: Pick<DevicePreferences, 'get'>
}

const browserPage = (): PreviewPage => ({ location: window.location, preferences: browserDevicePreferences })

/** `?preview=academy` turns the Academy on for this device, `?preview=off` turns it off again. */
export function keepPreviewsAsked({ location, preferences }: PreviewPage = browserPage()): void {
  const kept = preferences.get('previews')
  kept.value = previewsAsked(kept.value, location.search)
}

export function previewFeatureOn(feature: PreviewFeature, { location, preferences }: PreviewPage = browserPage()): boolean {
  return previewOn(feature, location.hostname, preferences.get('previews').value)
}
