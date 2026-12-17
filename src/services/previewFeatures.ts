import { previewOn, previewsAsked, type PreviewFeature } from '../domain/previewFeatures'
import { browserDevicePreferences, type DevicePreferences } from './devicePreferences'

/** Where a page is and what it keeps: the address's host and query, and this device's preferences. */
interface PreviewPage {
  location: Pick<Location, 'hostname' | 'search'>
  preferences: Pick<DevicePreferences, 'get'>
}

const browserPage = (): PreviewPage => ({ location: window.location, preferences: browserDevicePreferences })

/** Read once as a page starts (ticket 1392): an address's `?preview=academy` turns the Academy on for this device, on
 * any page of the site, and `?preview=off` turns it off again. */
export function keepPreviewsAsked({ location, preferences }: PreviewPage = browserPage()): void {
  const kept = preferences.get('previews')
  kept.value = previewsAsked(kept.value, location.search)
}

/** Whether a preview feature shows on this page: on its host, or as this device keeps it. */
export function previewFeatureOn(feature: PreviewFeature, { location, preferences }: PreviewPage = browserPage()): boolean {
  return previewOn(feature, location.hostname, preferences.get('previews').value)
}
