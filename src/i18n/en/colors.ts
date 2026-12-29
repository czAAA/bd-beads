import type { Finish } from '../../domain/colorCatalog'
import type { Translated } from '../translated'

const colorNames: Record<string, string> = {
  black: 'Black',
  white: 'White',
  red: 'Red',
  orange: 'Orange',
  yellow: 'Yellow',
  green: 'Green',
  teal: 'Teal',
  blue: 'Blue',
  purple: 'Purple',
  pink: 'Pink',
  brown: 'Brown',
  grey: 'Gray',
  beige: 'Beige',
  gold: 'Gold',
  silver: 'Silver',
  crystal: 'Crystal',
  iridescent: 'Iridescent',
  lime: 'Lime',
  aqua: 'Aqua',
  navy: 'Navy',
  copper: 'Copper',
}

export const colors = {
  colorNames,
  palette: {
    pickerLabel: 'Palette colors',
    colorLabel: 'Color',
    undoButton: 'Undo',
    redoButton: 'Redo',
    rotateButton: 'Rotate',
    customColorLabel: 'Custom color',
    /** {finish} and {family} in the language's order. */
    catalogColorName: '{finish} {family}',
    customColors: 'Custom colors',
    addAnotherColor: 'Add another color',
    addTabBead: 'Bead colors',
    addTabCustom: 'Custom color',
    basicColors: 'Basic colors',
    addAllColors: 'Add all',
    /** {section} is the catalog's own name. */
    codeInCatalog: '{section} code {code}',
    nudgeCoded: "Already in {section} as code {code}, so it's added a shade apart.",
    nudgeCustom: "Already in Custom colors, so it's added a shade apart.",
    moveSection: 'Move section {section}',
    removeSection: 'Remove section {section}',
    removeSectionTitle: 'Remove the {section} colors?',
    removedSection: '{section} colors removed from the Palette.',
    wheelLabel: 'Hue and saturation',
    /** {hue} is in degrees. */
    wheelValue: 'hue {hue}°, saturation {saturation}%',
    brightnessLabel: 'Brightness',
    brightnessValue: '{brightness}%',
    hexLabel: 'Hex color',
    hexInvalid: 'Enter a color like #1a2b3c.',
    previewLabel: 'New color',
    addToPalette: 'Add {hex} to the Palette',
    pickFromCanvasLabel: 'Pick color from Canvas',
    pickThisColorLabel: 'Pick this color',
    removed: 'Color removed from the Palette.',
    removeSwatch: 'Remove {hex} from the Palette',
    editPalette: 'Edit Palette',
    doneEditingPalette: 'Done editing',
    lettersLine: 'Show each color\'s letter on its swatch and on the Canvas\'s beads; the Frame has its own switch.',
    swatchLetter: '{name}, letter {letter}',
    letterField: 'Letter of {name}',
    letterSwapped: '{name} is now {letter}. {other} had it and is now {otherLetter}.',
    removeConfirmTitle: 'Remove color?',
    removeConfirmMessage: '{hex} will leave the Palette.',
    /** After `removeConfirmMessage`, when beads are painted in the color. */
    removeConfirmBeads: { one: 'The {count} bead painted in it goes too.', other: 'The {count} beads painted in it go too.' },
    /** After `removeAllConfirmMessage`, when beads are painted in the colors. */
    removeAllConfirmBeads: { one: 'The {count} bead painted in them goes too.', other: 'The {count} beads painted in them go too.' },
    removeConfirmButton: 'Remove',
    removeCancelButton: 'Cancel',
    removedAll: 'Custom colors removed from the Palette.',
    removeAllConfirmTitle: 'Remove all custom colors?',
    removeAllConfirmMessage: {
      one: '{count} color will leave the Palette.',
      other: '{count} colors will leave the Palette.',
    },
    removeAllConfirmButton: 'Remove all',
    /** {code} is the maker's code, {query} the search text, {filters} the names of the filters that are on. */
    beadColors: {
      /** {bead} is the Bead's label. */
      open: 'Add {bead} colors',
      info: 'About these colors',
      codeCount: 'codes: {count}',
      /** After `codeCount`, when not every code is shown. */
      firstShown: 'first {count} shown',
      approximateName: 'Approximate color',
      approximateBody: 'Made from the color family and the Finish. The real bead may look different.',
      /** After a color's name. */
      approximateSuffix: ', approximate color',
      filters: 'Filters',
      filtersOn: 'Filters, {count} on',
      label: 'Colors of this Bead',
      search: 'Find a code or color',
      approximate: 'Approximate colors: makers publish no hex, so each swatch is made from the color family and the finish.',
      photoColors: "Colors read from MIYUKI's photographs of each code: close to the real beads, not exact. A code with no read color is made from its color family and finish.",
      cardColors: "Colors read from TOHO's sample cards: close to the real beads, not exact. A code with no read color is made from its color family and finish.",
      inPalette: 'In the Palette',
      discontinued: 'Discontinued',
      rowName: '{code}, {family}, {finish}',
      /** {name} is `rowName`, {note} `discontinued`. */
      rowNote: '{name}, {note}',
      /** {name} is `rowName`, down to `heldLabel`. */
      add: '{name}, add to the Palette',
      remove: '{name}, remove from the Palette',
      heldLabel: '{name}, in the Palette',
      removeNote: 'A press on a code that is in the Palette takes it out again.',
      noMatch: 'No code matches {query}.',
      noMatchFiltered: 'No {filters} codes match {query}.',
      noneFiltered: 'No {filters} codes.',
      /** {sizes} is the code's sizes, {size} the Bead's. */
      otherSizes: '{code} exists in {sizes}, not in {size}.',
      colorFilter: 'Color',
      finishFilter: 'Finish',
      clearFilters: 'Clear filters',
      reportColor: 'Wrong or missing color?',
      /** {name} is a filter's. */
      valueCount: '{name}, {count}',
      loading: 'Loading the colors…',
      failed: 'The colors could not be loaded.',
      finishes: {
        transparent: 'Transparent',
        opaque: 'Opaque',
        ceylon: 'Ceylon',
        'silver-lined': 'Silver-lined',
        luster: 'Luster',
        matte: 'Matte',
        rainbow: 'Rainbow',
        metallic: 'Metallic',
        plated: 'Plated',
      } satisfies Record<Finish, string>,
    },
  },
  replaceColor: {
    /** {name} is the color's code, or its hex. */
    title: 'Replace {name}',
    /** The heading while a press replaces all of the Selection's colors. */
    titleMany: { one: 'Replace {count} color', other: 'Replace {count} colors' },
    searchMore: 'Search more',
    /** The old color's Tooltip, once another was chosen. */
    putBack: 'Puts the beads back',
    replace: 'Replace',
    /** The first of the Selection's colors: every one of them. */
    all: 'All',
    colorsToReplace: 'Colors to replace',
    replaced: { one: '{count} bead replaced', other: '{count} beads replaced' },
  },
  colorsUsed: {
    heading: 'Beads needed',
    rowName: { one: '{name}, {count} bead', other: '{name}, {count} beads' },
    /** Its layers' Beads can differ, so no average is named. */
    weightInfo:
      "An estimate, not an exact weight. It is each color's bead count × the average weight of its Bead, on the Canvas and in every Frame. The averages are from the makers' beads per kilogram, or from seller listings where the maker gives none. Real beads vary by color and finish.",
  },
  replaceBead: {
    selectLabel: 'Replace bead',
    confirmTitle: 'Replace bead?',
    /** {old} and {new} are the Bead's size in mm. */
    canvasMessage:
      'The Canvas\'s Bead changes from {old} to {new}. The Canvas will look different in proportion, but your design and its bead count stay exactly the same. You can undo this.',
    /** {oldSize} and {newSize} are the Frame's Estimated size in mm. */
    frameMessage:
      'The Frame\'s Bead changes from {old} to {new}, so the Frame will be about {newSize} instead of {oldSize}. It will look different in proportion, but your design and its bead count stay exactly the same. You can undo this.',
    /** For a Frame with a Looped fringe. */
    frameLoopsMessage:
      'The Frame\'s Bead changes from {old} to {new}, so the Frame will be about {newSize} instead of {oldSize}. A loop holds as many beads as fit it, so the number in each may change; beads that no longer fit are hidden, not lost. You can undo this.',
    confirmButton: 'Replace bead',
    /** After the Project's own Bead when the catalog's Bead of the same id has changed. */
    outdatedPostfix: '(as saved)',
    cancelButton: 'Cancel',
  },
}

export type ColorsTranslations = Translated<typeof colors>
