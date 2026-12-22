import type { PanelId } from '../../components/shell/panels'

export type OpenPanel = PanelId

/** By test id. The Frame tools menu's stands in where the margin sheet's own button is folded under it. */
export type ExportOpener = 'strip-export' | 'margin-export' | 'margin-frame-tools' | 'context-bar-export'

export type ExportScope = 'frame' | 'selection'

export type ExportChoice = 'png' | 'pdf'
