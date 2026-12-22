export type ResolvedTheme = 'light' | 'dark' | 'contrast'
/** 'device' is Match device. */
export type ThemePick = 'device' | ResolvedTheme

const DARK_QUERY = '(prefers-color-scheme: dark)'
const CONTRAST_QUERY = '(prefers-contrast: more)'

export interface DeviceTheme {
  dark: boolean
  moreContrast: boolean
}

export function resolveTheme(pick: ThemePick, device: DeviceTheme): ResolvedTheme {
  if (pick !== 'device') return pick
  if (device.moreContrast) return 'contrast'
  return device.dark ? 'dark' : 'light'
}

/** index.html's inline script sets the same two before first paint, so there is no flash. */
export function applyTheme(root: HTMLElement, theme: ResolvedTheme): void {
  root.dataset.theme = theme
  root.style.colorScheme = theme === 'dark' ? 'dark' : 'light'
  followThemeInBrowserBar(root)
}

/** Every `theme-color` meta takes the theme's `--surface`, so a picked theme beats the device's light or dark that
 * the metas' `media` would follow. Where the styles aren't there to ask, the metas are left alone. */
function followThemeInBrowserBar(root: HTMLElement): void {
  const surface = getComputedStyle(root).getPropertyValue('--surface').trim()
  if (!surface) return
  for (const meta of root.ownerDocument.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) meta.content = surface
}

/** Returns the way to stop. */
export function followDeviceTheme(
  win: Pick<Window, 'matchMedia'>,
  root: HTMLElement,
  getPick: () => ThemePick,
): () => void {
  const dark = win.matchMedia(DARK_QUERY)
  const contrast = win.matchMedia(CONTRAST_QUERY)
  const update = () => applyTheme(root, resolveTheme(getPick(), { dark: dark.matches, moreContrast: contrast.matches }))
  update()
  dark.addEventListener('change', update)
  contrast.addEventListener('change', update)
  return () => {
    dark.removeEventListener('change', update)
    contrast.removeEventListener('change', update)
  }
}
