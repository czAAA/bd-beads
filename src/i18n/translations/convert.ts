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
      /** The Grid step (ConvertImage card D2, ticket 1354): its labels, the pill on the picture (`{n}` picture pixels; `{w} × {h}` with a free height, ticket 1380),
       * the Steppers' names, the limit reasons (`{long}`, `{short}`, `{n}` beads) and the result (`{w} × {h}` beads, cm). */
      grid: {
        size: string
        gridWidth: string
        pill: string
        gridWidthValue: string
        smaller: string
        bigger: string
        pillFree: string
        gridHeight: string
        gridHeightValue: string
        shorter: string
        taller: string
        gridHeightFollows: string
        freeHeight: string
        freeHeightInfo: string
        freeHeightInfoLabel: string
        widthBeads: string
        /** The word after Width in beads, by its count. */
        beadUnit: PluralForms
        narrower: string
        wider: string
        widthCm: string
        heightBeads: string
        heightCm: string
        fewerAcross: string
        moreAcross: string
        showWhole: string
        backToOne: string
        turn: string
        mostBeads: string
        leastShort: string
        mostAcross: string
        leastAcross: string
        result: string
        locked: string
        moveLoupe: string
        corners: Record<'top-left' | 'top-right' | 'bottom-right' | 'bottom-left', string>
      }
      /** Each step's Step info (ticket 1388; ConvertImage card, Step info; `copy/convert.md`): the Step info button's
       * name, the Info dialog's tick and Grid's Play again, then per step an overview and one text per section, each
       * also its section's Info Tooltip. Crop's section is Picture's; on the Canvas, Grid's bead text is `grid.locked`. */
      stepInfo: {
        button: string
        dontShowAgain: string
        playAgain: string
        /** `{pasteKey}`, as in `pictureNote`; on touch the overview names no key. */
        picture: { overview: string; overviewTouch: string; picture: string }
        crop: { overview: string }
        grid: { overview: string; beadAndTechnique: string; size: string }
        gridOnCanvas: { overview: string; size: string }
        background: { overview: string; background: string; backgroundTool: string }
        colors: { overview: string; beadsAndColors: string }
        colorByColor: { overview: string; colorByColor: string }
      }
      /** The preview's floating bar (ticket 0780; Select is the editor's tool name): its tools. */
      makeEmpty: string
      compare: string
      /** Step 4's two section labels (ticket 1355). */
      background: string
      backgroundToolSection: string
      foundLine: string
      tolerance: string
      toleranceMin: string
      toleranceMax: string
      /** Tolerance's info button (ticket 0817): its accessible name and the Tooltip saying what it changes. */
      toleranceInfoLabel: string
      toleranceInfo: string
      /** The Background tool (ticket 0787): its name on the floating bar, and Start over for its steps. */
      backgroundTool: string
      startOver: string
      /** The lines on what the preview shows now (ticket 0896): Leave a color out's and Compare's chips, and the
       * Background step's tool line. */
      bandMakeEmpty: string
      bandBackground: string
      bandCompare: string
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
      colorsLabel: string
      /** Step 5's section label and the Colors stepper's buttons (ticket 1356). */
      beadsAndColors: string
      fewerColors: string
      moreColors: string
      whatPictures: string
      readingDetail: string
      readingLine: string
      flipLeftRight: string
      resultBeadsNeeded: string
      resultBeadsNeededCount: string
      /** The crop on the picture (ticket 1341): Keep all, on the Crop step. */
      keepAll: string
      /** Compare (ticket 0909): the chips over its halves, the narrow bar's Beads | Picture ("Show"), the preview's names. */
      compareChipPicture: string
      compareChipBeads: string
      compareShow: string
      compareBeads: string
      comparePicture: string
      compareSideBySideName: string
      comparePictureName: string
      /** The Finish row (tickets 0901, 1356): its value with all ticked, its note under the picture's own colors, the
       * reason line where too few codes are left (`{colors}` the colors, `{codes}` codesLeft) and Finish's note. */
      finish: {
        /** Finish\'s value with every Finish ticked. */
        all: string
        /** What joins the ticked Finishes' names: a short list, not a sentence, so no "and" (", ", Chinese "、"). */
        separator: string
        offExact: string
        colorsShort: string
        codesLeft: PluralForms
        note: string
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
