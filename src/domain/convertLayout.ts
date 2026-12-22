/** From the page's own size. */
export type ConvertLayout = 'phone' | 'tablet' | 'side' | 'desktop'

/** A portrait page is a Tablet from this width. */
const CONVERT_TABLET_MIN = 600
/** A landscape page is the Desktop's from this width. */
const CONVERT_DESKTOP_MIN = 1024

/** A square page is landscape. With no size yet it is the Desktop's, as in a test. */
export function convertLayoutFor(width: number, height: number): ConvertLayout {
  if (!(width > 0) || !(height > 0)) return 'desktop'
  if (width >= height) return width >= CONVERT_DESKTOP_MIN ? 'desktop' : 'side'
  return width >= CONVERT_TABLET_MIN ? 'tablet' : 'phone'
}
