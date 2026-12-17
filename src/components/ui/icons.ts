/** Icons v2 (DESIGN.md §4.5): the design system's SVG files drawn inline; don't redraw one, refresh the files
 * instead (DESIGN.md §6). */

/** @internal Its test checks every name against the design system's icon files. */
export const ICON_NAMES = [
  'academy',
  'account',
  'add-to-dock',
  'add-to-home',
  'add-to-shelf',
  'apple-share',
  'arrow-down',
  'arrow-left',
  'arrow-right',
  'arrow-up',
  'axis-centre',
  'axis-left-right',
  'axis-top-bottom',
  'bead',
  'camera',
  'check',
  'chevron-down',
  'chevron-left',
  'chevron-up',
  'close',
  'cloud',
  'cloud-off',
  'code',
  'coffee',
  'collapse-frame',
  'contrast',
  'convert-to-beads',
  'copy',
  'crop',
  'cut',
  'delete',
  'device',
  'erase',
  'expand-frame',
  'export',
  'external',
  'eye-off',
  'eyedropper',
  'fill',
  'fill-selection',
  'fit',
  'flip',
  'frame',
  'globe',
  'grid',
  'hand',
  'image',
  'import',
  'info',
  'install',
  'keyboard',
  'library',
  'link',
  'menu',
  'message',
  'mirror',
  'moon',
  'more',
  'mouse',
  'move-frame',
  'paint',
  'palette',
  'paste',
  'pencil',
  'pattern',
  'pdf',
  'pen-mode',
  'pen-mode-off',
  'picture-over-beads',
  'piece',
  'plus',
  'position-bottom',
  'position-left',
  'position-right',
  'position-top',
  'redo',
  'reference-image',
  'reset',
  'remove-line',
  'rotate',
  'rotate-canvas',
  'rotate-canvas-cube',
  'rotate-canvas-delica',
  'rotate-canvas-round',
  'row-highlight',
  'ruler',
  'save',
  'select',
  'select-all',
  'settings',
  'share',
  'shelf',
  'sidebar',
  'sign-out',
  'size',
  'sun',
  'turn-row-direction',
  'undo',
  'unlink',
  'warning',
  'zoom-in',
  'zoom-out',
] as const

export type IconName = (typeof ICON_NAMES)[number]

/** Whether a name made from data (a Form factor's id, ticket 1082; an Academy Article's icon, ticket 1394) is one of the set's icons. */
export function isIconName(name: string): name is IconName {
  return (ICON_NAMES as readonly string[]).includes(name)
}

/** The drawing of a Form factor's bead turning (ticket 1082; Icons README), for a button that turns the bead; a Form
 * factor with no drawing keeps the plain `rotate-canvas`. */
export function rotateBeadIcon(formFactor: string | undefined): IconName {
  const drawn = `rotate-canvas-${formFactor}`
  return formFactor && isIconName(drawn) ? drawn : 'rotate-canvas'
}

/** The sizes the design system uses (README, Iconography): 12 the picker chevron, 14 expand, panel marks and saved check, 15 buttons, 16 links, rows,
 * zoom and messages, 17 the Edit row, 18 tool tabs, 22 the BottomToolbar and Dock (ticket 168, 79), 28 the Tool pill's colour tile, where the palette is the swatch (ticket 0829), 40 an Academy article card's picture (ticket 1394). */
export type IconSize = 12 | 14 | 15 | 16 | 17 | 18 | 20 | 22 | 28 | 34 | 40

const files = import.meta.glob<string>('../../../docs/design/system/assets/Icons/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
})

/** Every icon's drawing: the SVG file's children, without the outer <svg> and its fixed ink stroke. */
export const ICON_BODIES: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(files).map(([path, svg]) => [
    /([^/]+)\.svg$/.exec(path)![1],
    svg
      .replace(/^[\s\S]*?<svg[^>]*>/, '')
      .replace(/<\/svg>\s*$/, '')
      .replace(/<metadata>[\s\S]*?<\/metadata>/, '') // the files' provenance blob is not drawing, and shows up as text
      .trim(),
  ]),
)
