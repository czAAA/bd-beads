export const EXPORT_QUALITIES = ['low', 'medium', 'high'] as const
export type ExportQuality = (typeof EXPORT_QUALITIES)[number]

export const DEFAULT_EXPORT_QUALITY: ExportQuality = 'medium'

/** Undefined when it is not one. */
export function parseExportQuality(raw: string): ExportQuality | undefined {
  return EXPORT_QUALITIES.find((quality) => quality === raw)
}

/** The sheet is A4 whatever the dpi. The PDF is not on the slider (ADR 0076). */
export const PNG_DPI_BY_QUALITY: Record<ExportQuality, number> = { low: 150, medium: 300, high: 450 }

/** Rounded up to 0.1 MB, to a whole MB from 10 MB, so the figure is never less than the file (ADR 0076). Undefined
 * under 0.1 MB, which reads "< 0.1 MB". */
export function shownMegabytes(bytes: number): number | undefined {
  if (bytes < 100_000) return undefined
  const tenths = Math.ceil(bytes / 100_000)
  return tenths >= 100 ? Math.ceil(bytes / 1_000_000) : tenths / 10
}

/** For the PDF's picture pages and the text picture under each chart page (ADR 0076). */
export const PDF_PAGE_DPI = 300
