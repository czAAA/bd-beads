// The margin sheet's sizes (MarginSheet card, ticket 0683): one source for its form rule, the canvas that
// draws it and the controls laid over it. Their CSS twins (design-values.css, bundle.css, tokens.json) are held to these
// by marginSizes.test.ts.

/** The margin sheet's px at scale 1, which `marginScale` multiplies (ticket 0698). */
export const MARGIN_PX = {
  /** The drafting sheet's band, where the scale is 1 (80, ticket 1213), and the scale's bounds (0698). The sheet is drawn
   * at its band over 80 between them, the same layout all the way down (ticket 1300); under the least it is bare. The
   * least is 0.3 on every device: a 24px band, where the Homepage demo's tablet sheet still holds its row (ticket 1300). */
  scale: { band: 80, min: 0.3, max: 1.5 },
  /** The band height, at scale 1, of the full form (ticket 1213): its two-row foot (tickets 1176, 1258), 12px up, the
   * 24px facts and the 26px strip, stands clear of the Frame's line and its outset. */
  band: { full: 80 },
  /** The band's row down from the sheet's top and in from its sides, and the inner border's inset. */
  place: { top: 14, side: 14, border: 10 },
  /** The foot's inset from the sheet's sides and bottom edge (ticket 1258): clear inside the border. */
  foot: { side: 14, bottom: 12 },
  /** The sheet's outer corners. */
  sheetRadius: 12,
  /** The inner border's corners. */
  borderRadius: 6,
  /** The Frame's name in the band at its least, cut with an ellipsis, and what stands between it and Expand the Frame
   * (ticket 1258). */
  nameLeast: 80,
  nameGap: { mouse: 4, touch: 12 },
  /** A tool in the full form's row, and that row's height. */
  tool: 28,
  /** The bare form's Move bar and Frame tools button. */
  tab: 24,
  /** Row progress's strip in the foot (ticket 1176). */
  strip: 26,
  /** The Move bar's hit area, the gutter handle's width. */
  moveWidth: 56,
  /** Between the band's Row progress, Move bar and tools. */
  gap: 4,
  /** A tool's icon. */
  icon: { full: 16, bare: 14 },
  /** The current pass's mark (ticket 0685): the pill's room round its number, and the tick's thickness. */
  pass: { pillPad: 2, tick: 3 },
  /** Expand the Frame (MarginSheet card, tickets 1169, 1260): the room round its line where no numbers stand
   * (`inset`, smaller under bp-tablet), the room between the numbers and the line (`numbers`), and the bead pitch its
   * rows are woven at, smaller in a drawing area up to `narrowAt` wide. */
  expanded: { inset: { full: 6, compact: 4 }, numbers: 3, pitch: { wide: 28, narrow: 26 }, narrowAt: 1500, tablet: { rails: 266, progress: 60, pillGap: 8, pillEdge: 4 }, phone: { gutter: 44, foot: { upright: 108, sideways: 64 }, numbers: { left: 22, top: 14 }, mostPitch: 26 } },
} as const
