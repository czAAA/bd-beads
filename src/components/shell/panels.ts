import type { Translations } from '../../i18n/translations'

export type PanelId = 'menu' | 'project' | 'export'

export interface PanelDescriptor {
  id: PanelId
  title: (t: Translations) => string
  /** By test id. */
  anchor: string
  /** A `menu` of items; the others hold fields and are plain dialogs. */
  menu: boolean
  /** Opens without focusing a field, so a tablet's keyboard stays down. */
  skipsFields: boolean
  /** When not the standard panel width. */
  width?: string
  align?: 'start' | 'end'
  /** By test id: a press on one is the opener's own to toggle, not a press outside. */
  openers: readonly string[]
}

export const PANELS: Record<PanelId, PanelDescriptor> = {
  menu: { id: 'menu', title: (t) => t.header.menuButton, anchor: 'strip-menu', menu: true, skipsFields: false, openers: ['strip-menu'] },
  project: { id: 'project', title: (t) => t.header.projectPanelLabel, anchor: 'strip-project', menu: false, skipsFields: false, openers: ['strip-project'] },
  // Hung from the strip's last button, so it lines up with its right edge. Its Quality slider raises no keyboard, so it
  // may take focus.
  export: {
    id: 'export',
    title: (t) => t.panels.project.exportHeading,
    anchor: 'strip-export',
    menu: false,
    skipsFields: false,
    width: 'var(--panel-width-small)',
    align: 'end',
    openers: ['strip-export', 'margin-export', 'context-bar-export'],
  },
}

export const PANEL_OPENERS = Object.values(PANELS)
  .flatMap((panel) => panel.openers)
  .map((testId) => `[data-testid="${testId}"]`)
  .join(', ')
