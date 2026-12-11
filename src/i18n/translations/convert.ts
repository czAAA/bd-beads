import type { ConvertStep } from '../../composables/import/useConvertSteps'
import type { CropHandle } from '../../domain/convertSize'
import type { PluralForms } from '../plural'

/** Convert image. */
export interface ConvertTranslations {
  // Convert image (CONTEXT.md, ADR 0010). Strings holding `{formats}` or `{maxSizeMb}` are
  // filled by formatImageLimits (domain/imageConversion.ts) from the validation constants, so never write the numbers
  // here.
  convertImage: {
    /** While a chosen picture is read (Loading card). */
    readingPicture: string
    /** While the picture's colors are reduced, past a blink (ticket 1163; Loading card). */
    findingColors: string
    /** Over the picture while the beads are converted again (ticket 1353; Loading card). */
    converting: string
    /** The New Project form's button that opens the wizard. */
    fileLabel: string
    /** The limits, shown as helper text under the file input and repeated as its `title`. */
    limitsHint: string
        /** The converter's leave confirmation (ADR 0086): asked once a picture is set. */
    leave: {
      title: string
      message: string
      confirmButton: string
      cancelButton: string
    }
    /** The Convert image wizard (spec 0645; ConvertImage, ValueSlider, FoundColorRow cards; `copy/convert.md`). */
    wizard: {
      title: string
      /** The stepped converter (ticket 1353, D1; StepFooter card): each step's name and one line (its Tooltip and its
       * panel's head), the footer's buttons and destination (`{name}`, `{project}`), and the panel's result lines. */
      steps: {
        names: Record<ConvertStep, string>
        lines: Record<ConvertStep, string>
        back: string
        next: string
        convert: string
        newProject: string
        addsTo: string
        beadsInStep4: string
        nothingToSet: string
        noPicture: string
        /** `{file}`, `{width}`, `{height}`; and `{grid}` ("64×64") with `{colors}` counted. */
        fileLine: string
        beadsLine: string
        turnAndFlip: string
      }
      /** Why the steps after the first and Next are off until a picture is set. */
      addPictureFirst: string
      chooseFile: string
      paste: string
      takePhoto: string
      turn: string
      /** The menu beside the picture's file name: Choose file and Paste. */
      replace: string
      /** The Picture section's Note until the first picture: every way in and the limits (formatImageLimits); the
       * keyboard one names the device's paste key, `{pasteKey}` (ticket 0846), as does `dropOrPaste`. */
      pictureNote: string
      pictureNoteTouch: string
      /** Under the file name: "256×192 px". */
      pictureSize: string
      dropHere: string
      dropOrPaste: string
      dropToUse: string
      dropToConvert: string
      dropLimits: string
      /** The preview's floating bar (ticket 0780; Select is the editor's tool name): its tools. */
      /** The Grid step (ConvertImage card D2, ticket 1354): its labels, the pill on the picture (`{n}` picture pixels),
       * the Steppers' names, the limit reasons (`{long}`, `{short}`, `{n}` beads) and the result (`{w} × {h}` beads, cm). */
      grid: {
        size: string
        gridSize: string
        pill: string
        gridSizeInfo: string
        gridSizeInfoLabel: string
        gridSizeValue: string
        smaller: string
        bigger: string
        across: string
        fewerAcross: string
        moreAcross: string
        showWhole: string
        backToOne: string
        howTo: string
        howToLabel: string
        turn: string
        mostBeads: string
        leastShort: string
        mostAcross: string
        leastAcross: string
        result: string
        locked: string
        corners: Record<'top-left' | 'top-right' | 'bottom-right' | 'bottom-left', string>
      }
      makeEmpty: string
      compare: string
      /** The Background step (ticket 0780): the switch and its Info (ticket 0894), the stage in hand as a numbered line
       * (ticket 0863), what was found, Tolerance and its ends, and what was removed (`{count}` beads). */
      removeBackground: string
      removeBackgroundOff: string
      stageFind: string
      stageRemove: string
      foundLine: string
      tolerance: string
      toleranceMin: string
      toleranceMax: string
      /** Tolerance's info button (ticket 0817): its accessible name and the Tooltip saying what it changes. */
      toleranceInfoLabel: string
      toleranceInfo: string
      removeFound: string
      removed: string
      removedLine: PluralForms
      showFound: string
      /** The Background tool (ticket 0787): its name on the floating bar, and Start over for its steps. */
      backgroundTool: string
      startOver: string
      /** The lines on what the preview shows now (ticket 0896): Leave a color out's and Compare's chips, and the
       * Background step's tool line. */
      bandMakeEmpty: string
      bandBackground: string
      bandCompare: string
      /** The Colors slider's max end ("max {value}"). */
      maxLabel: string
      /** The Colors slider's hint, `{n}` every color the picture has; the Color by color row and its empty count. */
      colorsHint: string
      /** The hint while the picture has more colors than the slider offers (MAX_IMAGE_COLORS). */
      colorsHintCapped: string
      colorByColor: string
      emptyCount: string
      /** The part's handles' names, each edge and corner. */
      crop: Record<CropHandle, string>
      /** A grid's size in beads, as the preview is named. */
      resultGrid: string
      /** The footer's color count after the size. */
      colorsCount: PluralForms
      /** The preview's accessible name. */
      previewName: string
      previewEmpty: string
      zoomLevel: string
      /** The Colors section's source control, "colors from" (ticket 1339), and what each source does. */
      matchTo: string
      /** The Note under a Color catalog: `{catalog}` its name as the Palette's section, `{size}` the size its codes are taken in. */
      beadPaletteNote: string
      /** The catalog's note for one with measured colors (ticket 0886), as beadPaletteNote. */
      beadPaletteNotePhotos: string
      /** The same for a catalog whose colors were read from TOHO's sample cards (ticket 1068). */
      beadPaletteNoteCards: string
      exact: string
      codesInSize: PluralForms
      /** The count line's measured part (ticket 0905): the codes left in the Finishes whose color was read. */
      measuredIn: string
      /** The found-colors table's headings (Empty and Change are the buttons' names). */
      fromPicture: string
      becomes: string
      beadsColumn: string
      /** A found color's actions and states (FoundColorRow card). */
      keepExact: string
      change: string
      empty: string
      noBead: string
      keptExact: string
      remapped: string
      pictureColor: string
      newPalette: string
      /** A found color's row, as a screen reader names it. */
      rowName: PluralForms
      /** The empty preview on touch (ticket 0846): where the picture goes and the ways in, nothing to drop. */
      emptyTouchTitle: string
      emptyTouchLine: string
      exactNote: string
      /** The Colors slider's hints under Exact (ticket 0863): its colors are not beads to buy. */
      colorsHintExact: string
      colorsHintExactCapped: string
      /** The Info buttons' names (ticket 0894): one setting's (`{name}`: Colors, Remove background) and match to's. */
      whatDoes: string
      whereColorsFrom: string
      /** The steps' panels (ticket 0896): their labels, the line under Colors for each source (`{bead}` the Bead in lower
       * case), Colors' name, the drop zone's Info, the file being read (`{file}`, `{mb}`) and the line
       * meanwhile, and Flip. */
      pictureLabel: string
      beadAndTechnique: string
      matchedBead: string
      matchedExact: string
      colorsLabel: string
      whatPictures: string
      readingDetail: string
      readingLine: string
      flipLeftRight: string
      resultBeadsNeeded: string
      resultBeadsNeededCount: string
      /** The crop on the picture (ticket 1341): Keep all, on the Crop step. */
      keepAll: string
      /** Clean up (ticket 0906, DS-3): the popover's title, the button's name (`{line}` its first line), Info, switch,
       * steps and their off reason, the counts, the pixel-art lines, and Drop colors used by few beads with its Info, stepper names
       * and result (`colorsJoined` then `joinedBeads`, joined by " · "). */
      cleanUp: {
        title: string
        whatDoes: string
        whatDoesBody: string
        strayBeads: string
        strength: string
        light: string
        medium: string
        strong: string
        turnOnFirst: string
        cleaned: PluralForms
        none: string
        smallJoined: PluralForms
        off: string
        left: PluralForms
        offForPixelArt: string
        everyPixel: string
        pixelArtLine: string
        singleKept: PluralForms
        smallColors: string
        smallColorsWhat: string
        smallColorsBody: string
        under: string
        leastBeads: string
        fewer: string
        more: string
        stepOff: string
        colorsJoined: PluralForms
        joinedBeads: PluralForms
        everyColorStays: string
        /** The Clean up button's first line with its name before it (ticket 0966): "Clean up · off for pixel art". */
        named: string
      }
      /** Compare (ticket 0909): the chips over its halves, the narrow bar's Beads | Picture ("Show"), the preview's names. */
      compareChipPicture: string
      compareChipBeads: string
      compareShow: string
      compareBeads: string
      comparePicture: string
      compareSideBySideName: string
      comparePictureName: string
      /** The match kept to chosen Finishes (ticket 0901, DS-2): the line under Colors with Finishes on (`{finishes}` their
       * names in lower case, or `{count}` of them from 4), the Finish button's name with its count, why it is off, the
       * too-few line and the foot's colors line (`{colors}` the colors, `{codes}` codesLeft), and Finish's note. */
      finish: {
        matched: string
        matchedMany: PluralForms
        /** What joins the Finish names in `matched`: a short list, not a sentence, so no "and" (", ", Chinese "、"). */
        separator: string
        buttonOn: string
        offExact: string
        tooFew: PluralForms
        colorsShort: string
        codesLeft: PluralForms
        note: string
      }
      /** One color fewer and one more (ticket 0904, DS-2): the card's and its field's name, the field's label and range
       * (`{max}` the most colors), the ends in place of a neighbour, the slider's right end past its last value
       * (`{value}`), and why a neighbour that gives the beads shown is off. */
      neighbours: {
        name: string
        typeNumber: string
        range: string
        noFewer: string
        noMore: string
        pastEnd: string
        same: string
      }
      /** Brightness, Contrast and Saturation (ticket 0908, DS-3): the Lighting row, its sun button, the Lighting
       * popover, each slider's name, ends (less, more) and reset, and the column's line naming the moved ones. */
      lighting: {
        more: string
        title: string
        whatDoes: string
        whatDoesBody: string
        brightness: string
        contrast: string
        saturation: string
        ends: Record<'brightness' | 'contrast' | 'saturation', readonly [string, string]>
        reset: string
        atZero: string
        moved: string
      }
      /** Fewer colors found than asked (ticket 0928): the Colors slider's value with both numbers, and the result's
       * colors where the picture has no more to give in the colors matched to. */
      fewerFound: {
        asked: string
        /** The value itself, numbers only so it fits beside More for the colors in every language (ticket 1253); `asked`
         * is what it says to a screen reader. */
        short: string
        allGiven: string
      }
      /** The chip over the beads while the background is found and the Background popover is closed (ticket 0930): what
       * was found, then Remove what was found and Turn off. */
      backgroundChip: string
      backgroundTurnOff: string
      /** `exact`'s short name, where a segmented control has no room for it: Convert to beads on the Canvas (ticket 0966). */
      exactShort: string
      /** The foot's name as a screen reader lists the converter's regions (ticket 0995): what the picture makes. */
      resultLabel: string
    }
    /** One per reason a picture can be turned away (see domain/imageConversion.ts's ImageRejection). */
    errors: {
      heic: string
      svg: string
      unsupportedFormat: string
      tooLarge: string
      tooManyPixels: string
      decodeFailed: string
    }
    /** Create Project's toast (ticket 0968, Message card): the Project it made, `{name}`, and where it is kept. */
    createdToast: string
  }
}
