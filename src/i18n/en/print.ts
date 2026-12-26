import type { Translated } from '../translated'

export const print = {
  quantities: {
    heading: 'Beads needed',
    noProjectMessage: 'Open a Project to see how many beads it needs',
    noColorsMessage: 'Nothing painted yet',
    gramsUnit: 'g',
    /** {grams} is the average weight of one bead. */
    weightInfo:
      "An estimate, not an exact weight. It is bead count × about {grams} g per bead. The average is from the maker's beads per kilogram, or from seller listings where the maker gives none. Real beads vary by color and finish.",
    weightInfoLabel: 'How the weight is worked out',
    /** {count} is the whole piece's total, {small} its 15/0 beads. */
    pieceTotal: 'These counts are one face of {faces}. Whole piece: {count} · 15/0: {small}',
    pieceLines: { triangles: 'Triangles', edgeBeads: 'Edge Beads', hingeBeads: 'Hinge Beads', tips: 'Triangle Tips', hingePins: 'Hinge Pins' },
    frontBackNote: 'These counts are the whole star, front and back.',
    paletteNote: 'Palette colors, not bead codes',
    paletteInfo:
      "Colors without a code are the Palette's own, picked on screen rather than from the Bead's color catalog, so no bead is named for them. A color picked from the color catalog shows its code here.",
    /** `weightInfoLabel` once the note explains more than the weight. */
    infoLabel: 'About these counts',
  },
  print: {
    /** As "60×80 · TOHO Cube 1.5mm · ≈ 9 × 12 cm". */
    metaLine: '{size} · {bead} · ≈ {estimate}',
    metaLineNoEstimate: '{size} · {bead}',
    /** On page 1, when the chart is split over pages. */
    readParts: 'Lines: the chart parts, each on its own page with every row and column numbered.',
    beadsNeededSee: 'Beads needed: {summary} · see page {page}',
    columnColor: 'Color',
    columnCode: 'Code',
    columnBeads: 'Beads',
    columnGrams: 'Grams',
    /** A color's line in Beads needed: "Opaque Red (#E63746)". */
    colorWithHex: '{name} ({hex})',
    partPage: 'part {part} · page {page}',
    partPageShort: '{part} · p {page}',
    beadsNeeded: 'Beads needed',
    total: 'Total',
    beadsGrams: 'beads · grams',
    beadsCount: { one: '{count} bead', other: '{count} beads' },
    gramsNote: '≈ {count} {bead} a gram, rounded up.',
    spares: 'Buy about 10% more for spares.',
    noColors: 'Nothing painted yet',
    byMaker: 'by {maker}',
    /** Before the address, which isn't translated; `coverTag` goes under it. */
    madeWith: 'Made with',
    coverTag: 'Free bead pattern maker.',
    partArea: 'Part {part} · columns {columns} · rows {rows}',
    continuesBoth: 'Continues right on page {right}, below on page {below} →',
    continuesRight: 'Continues right on page {right} →',
    continuesBelow: 'Continues below on page {below} →',
    /** When the parts continue on the next sheet, not to the right or below. */
    continuesOn: 'Continues on page {next} →',
    lastPart: 'Last part',
    keyOnPage: 'Colors on this page',
    /** Words only: letters and numbers are not translated. */
    wordChart: {
      title: 'Word chart',
      /** The key's item for an empty position, next to `*`. */
      empty: 'empty',
      nextRows: 'Rows {rows} on page {page} →',
      /** {row} is 1 unless the rows are worked from the bottom or the right. */
      firstTop: 'Row {row} is at the top of the picture.',
      firstRight: 'Row {row} is at the right of the picture.',
      firstBottom: 'Row {row} is at the bottom of the picture.',
      firstLeft: 'Row {row} is at the left of the picture.',
      /** Rows begun partway (brick stitch): {row} is the first row, {next} the first one on its other side. */
      middleToTop: 'Start at row {row} and work to the top of the picture. Then go on from row {next} with the other end of the thread.',
      middleToRight: 'Start at row {row} and work to the right of the picture. Then go on from row {next} with the other end of the thread.',
      middleToBottom: 'Start at row {row} and work to the bottom of the picture. Then go on from row {next} with the other end of the thread.',
      middleToLeft: 'Start at row {row} and work to the left of the picture. Then go on from row {next} with the other end of the thread.',
      /** Printed above that first one. */
      otherEnd: 'Go on with the other end of the thread, at the first bead of row {row}.',
      loomRead: 'All rows read left to right.',
      /** For rows that run down the picture, a pattern lying sideways. */
      loomReadDown: 'All rows read top to bottom.',
      evenCount: 'Even count.',
      oddCount: 'Odd count.',
      sides: '(L) starts at the left, (R) at the right.',
      /** For rows that run down the picture, a pattern lying sideways. */
      sidesDown: '(L) starts at the top, (R) at the bottom.',
      runNote: 'A run is a count and a bead: 2 {bead} is two beads of C.',
      firstCentre: 'Round 1 is at the centre; each round goes round the shape.',
      firstPoint: 'Row 1 is the pair at the point; the rows go back and forth.',
      firstBase: 'Row 1 is the top\'s base row; each row reads left to right, then each strand from the left, top to bottom.',
      firstWidest: 'Row 1 is the top\'s widest row; the rows go up from it to the point, then down from it to the lowest, each read left to right; then each strand from the left, top to bottom.',
      firstLowestWidest: 'Row 1 is the lowest of the top\'s widest rows; the rows go up from it to the point, then down from it to the lowest, each read left to right; then each strand from the left, top to bottom.',
      firstBaseLoops: 'Row 1 is the top\'s base row; each row reads left to right, then each loop from the outermost in, from its left base bead round to its right one. Base beads count from the left.',
      /** The same four for a top whose rows carry (L) and (R), brick stitch's. */
      markedBase: 'Row 1 is the top\'s base row; the rows go back and forth up from it. Then each strand from the left, top to bottom.',
      markedWidest: 'Row 1 is the top\'s widest row; the rows go back and forth, up from it to the point, then down from it to the lowest; then each strand from the left, top to bottom.',
      markedLowestWidest: 'Row 1 is the lowest of the top\'s widest rows; the rows go back and forth, up from it to the point, then down from it to the lowest; then each strand from the left, top to bottom.',
      markedBaseLoops: 'Row 1 is the top\'s base row; the rows go back and forth up from it. Then each loop from the outermost in, from its left base bead round to its right one. Base beads count from the left.',
      partsThenJoins: 'Each part is beaded round by round from its centre, in making order, then the joins.',
      faceNote: 'This chart is one face: {parts} of the Kaleidocycle\'s {total} triangles. Make a Frame for each other face to chart its design.',
      pairNote: '(2A) is a corner pair: two beads picked up together. A side ends at |.',
      middlePairNote: '(2A) is the middle pair: two beads picked up together.',
      /** On brick stitch with a Drop. */
      stackNote: 'A bracket is one stack, its beads in the order you pick them up. Other ways to make the first row, the ladder, may change the order inside its stacks.',
      earringsCopy: 'Make this earring twice: the second is an exact copy of the first.',
      earringsTwo: 'Two earrings: make the first, then the second, which follows it with its own rows.',
    },
  },
}

export type PrintTranslations = Translated<typeof print>
