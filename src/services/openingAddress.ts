import { parseOpeningAddress, type OpeningAddress } from '../domain/openingAddress'

/** Puts the plain address back, so a reload after the person has moved on opens as usual; a bookmark still asks
 * again. */
export function takeOpeningAddress(): OpeningAddress {
  const address = parseOpeningAddress(location.search)
  if (address.savedProjects || address.firstProject || address.project || address.newProject || address.convertImage) {
    try {
      history.replaceState(history.state, '', location.pathname + location.hash)
    } catch {
      // The address stays as it was: a reload asks the same again, which is harmless.
    }
  }
  return address
}
