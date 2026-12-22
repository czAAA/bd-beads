// Their CSS twins (design-values.css, bundle.css, tokens.json) are held to these by marginSizes.test.ts.

/** At scale 1, which `marginScale` multiplies. */
export const MARGIN_PX = {
  /** `band` is where the scale is 1; under `min` the sheet is bare. `min` is a 24px band, where the Homepage demo's
   * tablet sheet still holds its row. */
  scale: { band: 80, min: 0.3, max: 1.5 },
  /** Its two-row foot, 12px up, the 24px facts and the 26px strip, stands clear of the Frame's line and its outset. */
  band: { full: 80 },
  /** The band's row down from the sheet's top and in from its sides, and the inner border's inset. */
  place: { top: 14, side: 14, border: 10 },
  /** From the sheet's sides and bottom edge: clear inside the border. */
  foot: { side: 14, bottom: 12 },
  sheetRadius: 12,
  /** The inner border's. */
  borderRadius: 6,
  /** The Frame's name at its least, cut with an ellipsis, and what stands between it and Expand the Frame. */
  nameLeast: 80,
  nameGap: { mouse: 4, touch: 12 },
  /** A tool in the full form's row, and that row's height. */
  tool: 28,
  /** The bare form's Move bar and Frame tools button. */
  tab: 24,
  /** Row progress's strip in the foot. */
  strip: 26,
  /** The Move bar's hit area, the gutter handle's width. */
  moveWidth: 56,
  /** Between the band's Row progress, Move bar and tools. */
  gap: 4,
  icon: { full: 16, bare: 14 },
  /** The pill's room round its number, and the tick's thickness. */
  pass: { pillPad: 2, tick: 3 },
  /** `inset` is the room round the Frame's line where no numbers stand, `numbers` the room between them and the
   * line, `pitch` the bead pitch the rows are woven at, narrow in a drawing area up to `narrowAt` wide. */
  expanded: { inset: { full: 6, compact: 4 }, numbers: 3, pitch: { wide: 28, narrow: 26 }, narrowAt: 1500, tablet: { rails: 266, progress: 60, pillGap: 8, pillEdge: 4 }, phone: { gutter: 44, foot: { upright: 108, sideways: 64 }, numbers: { left: 22, top: 14 }, mostPitch: 26 } },
} as const
