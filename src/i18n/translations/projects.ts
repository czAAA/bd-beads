import type { FrameShapeId, FringeStyle } from '../../domain/frameShape'
import type { BandFit, StarterCategoryId, StarterSizeName } from '../../domain/starters'
import type { PluralForms } from '../plural'

/** The Projects library, the Starters, saving, the Save reminder, Project files, switching and deleting Projects. */
export interface ProjectsTranslations {
  projects: {
    heading: string
    /** The Saved Projects list while the library hasn't arrived (spec 1018). */
    loading: string
    newProjectButton: string
    removeButton: string
    unknownBeadLabel: string
    /** The library's empty state: a title over a line saying where projects are kept. */
    emptyTitle: string
    emptyBody: string
    /** The empty library's three cards: what each one does (ticket 1314); `{max}` is Convert image's most colors. */
    emptyCardNewProject: string
    emptyCardImport: string
    emptyCardConvert: string
    /** The library's search field and sections, the Motif tags, Add to Shelf, Paste and a file's Shelf (spec 1284). */
    shelfSearch: string
    projectsSection: string
    shelfSection: string
    projectKind: string
    projectOpenKind: string
    noMotifsTitle: string
    noMotifsBody: string
    nothingNamed: string
    sectionFull: string
    motifUp: string
    motifDown: string
    motifDrag: string
    motifRename: string
    motifDelete: string
    motifSizeSaved: string
    recentlyDeleted: string
    recentlyDeletedInfo: string
    deletedEmpty: string
    deletedRestore: string
    deletedDeleteNow: string
    deletedProjectKind: string
    deletedMotifKind: string
    movedToRecentlyDeleted: string
    motifRestoreFull: string
    /** "deleted 2 days ago · 5 days left": {time} and the days left, which {count} counts. */
    deletedAgo: PluralForms
    /** The rail's Library size, named for screen readers (ticket 1319). */
    librarySize: string
    /** The storage state under it: kept by the browser, or not (its Info says what to do). */
    storageKept: string
    storageMayClear: string
    storageMayClearInfo: string
    /** The storage nudge (ticket 1319): its message, Recently deleted's offer with {size}, and a Project's offer. */
    storageShort: string
    storageEmptyDeleted: string
    saveAndDelete: string
    /** A Motif tag's last line, "12 beads · added Nov 12 · 3.1 KB": {count} beads, {date}, {size}. */
    motifFacts: PluralForms
    addToShelf: string
    addToShelfFull: string
    addToShelfTooBig: string
    addToShelfNoBeads: string
    newProjectFromSelection: string
    newProjectFromSelectionBody: string
    newProjectFromSelectionTooBig: string
    newProjectFromSelectionNoBeads: string
    /** A Project with a layer over the Fill cap (ticket 1317): the Project panel's quiet row, and its Tooltip on the row and the Info button. */
    hugeLayer: string
    hugeLayerBody: string
    /** "“{name}” is a new Project with {count} beads." */
    newProjectFromSelectionDone: PluralForms
    motifAdded: string
    motifArmedHint: string
    motifColorsChanged: string
    shelfImportTitle: string
    shelfImportMessage: string
    shelfKeepMine: string
    shelfTakeImported: string
    shelfMerge: string
    shelvesMerged: string
    shelvesMergedLeftOut: string
    motifName: string
    shelfNotKept: string
    motifAlreadyFirst: string
    motifAlreadyLast: string
    motifOrderSearching: string
    motifsAdded: PluralForms
    motifsAlreadyHeld: string
    motifsLeftOut: string
    motifTooBigForShelf: string
    openAsProject: string
    makeProject: string
    saveMotifFile: string
    copyMotif: string
    addMotifAsFrame: string
    saveShelf: string
    frameMotifName: string
    /** "3 pieces": a project's Pieces count, in the library row's Tooltip. */
    pieces: PluralForms
    /** "24 × 30 beads": a framed Project's size, on its library row (ticket 0982), with {width} and {height}. */
    rowSize: string
    /** A row's Piece count over the size gate, never counted (ticket 0716). */
    tooBigToCount: string
    /** The Tooltip of a row's count still being worked out in idle time (ticket 0716). */
    countingPieces: string
    /** "31 771 024 beads": a sealed Project's bead count, in its row (ticket 0716). */
    beads: PluralForms
    /** A sealed Project's row: "made {created} · saved {saved}", dates in the app's language (ticket 0716). */
    sealedDates: string
    /** "saved Nov 12": a library row's last save, the date short in the app's language (ticket 0982). */
    savedOn: string
    /** The open Project's kind label on the library page's rows (ticket 1315): "project · in editor", and one drawn in another tab. */
    projectInEditorKind: string
    projectInTabKind: string
    /** The Projects header's Sort (its name and its four orders) and Technique filter ("All" and its group's name). */
    sortLabel: string
    sortEdited: string
    sortCreated: string
    sortName: string
    sortSize: string
    filterAll: string
    filterLabel: string
    /** A row's "edited {time} ago", {time} spelt by `spanWords` ("3 days"). */
    editedAgo: string
    /** A row's details Tooltip with {created}, {edited}, {pieces} and {frames}; then `byMaker` with {maker}, when one is set. */
    rowDetails: string
    byMaker: string
    framesCount: PluralForms
    /** The Linked-file badge's Tooltip, with {file} its name. */
    linkedFile: string
    /** Duplicate (control `duplicate-project`) and its toast, with {name} the copy's. */
    duplicate: string
    duplicated: string
    /** Select mode on the library page (ticket 1320): the header's Select and the bar's Done, "{count} selected · {size}", Save as file and Delete. */
    select: string
    selectDone: string
    selectedCount: string
    saveAsFile: string
    selectDelete: string
    /** The one toast of a delete of several Projects, "3 Projects moved to Recently deleted." */
    movedManyToRecentlyDeleted: PluralForms
    /** The Activity map (ticket 1321, ProjectsLibrary card): its name, the folded heading, empty note, Show days and Hide days. */
    activityMap: string
    activityChanged: PluralForms
    activityEmpty: string
    activityShow: string
    activityHide: string
    /** The year chips ("Last year", then each year with data) and the Info Tooltip. */
    activityLastYear: string
    activityYears: string
    activityInfo: string
    /** A bead's Tooltip, {day} "Mon, Dec 7" and {projects} their names; without them when none is left in the library
     * (each deleted since), a whole sentence of its own (ticket 1333); and a day with nothing. */
    activityDay: PluralForms
    activityDayNoProjects: PluralForms
    activityNoDay: string
    /** The legend, "Less ... More". */
    activityLess: string
    activityMore: string
    /** A row's line when a day is picked ("12 beads that day") and the chip's accessible name. */
    activityThatDay: PluralForms
    activityClearDay: string
  }
  /** The Starter gallery and its setup (tickets 0596, 0597; StarterGallery card). */
  starters: {
    /** Step 1's title, "Starter"; lowercased, the crumb of the levels under it. */
    title: string
    /** Step 1's lead line, over the categories. */
    lead: string
    /** A category: its name, its step 2 lead line, and its card's count of options ("5 shapes"). */
    categories: Record<StarterCategoryId, { name: string; lead: string; count: PluralForms }>
    /** An option card's and the Estimated size's bead count, "165 beads". */
    beads: PluralForms
    /** The setup's Design choice: Use design or Start empty. */
    designLabel: string
    useDesign: string
    startEmpty: string
    /** Under Design once a size has turned the design off, with {size} the design's ("10 rounds"). */
    designOffNote: string
    /** Under Design on Start empty at the design's own size. */
    emptyNote: string
    /** The dot on the chip of the design's own size, for screen readers. */
    designSize: string
    /** The chips' group, "Usual sizes". */
    presetsLabel: string
    /** The setup picture's name, with {option} the Starter's ("Star, with design"). */
    pictureWithDesign: string
    pictureEmpty: string
    /** A size as a caption or the note names it, by the setting it is in ("10 rounds", "part size 5", "EU 54"). */
    sizes: Record<StarterSizeName, PluralForms>
    /** Beside a Custom frame's first size label: what it counts ("from the centre", "rounds a triangle"). */
    hints: Record<FrameShapeId, string>
    /** Beside the other size labels (ticket 0597): what each counts ("one bead fewer each", "cm, measured snug"), a
     * Ring size's in each Size system. */
    sizeHints: Record<'topRows' | 'fringeLength' | 'width' | 'ringSize' | 'ringSizeUs' | 'wrist', string>
    /** A Ring's or Band's sizes in the setup (ticket 0597): each stepper's label and its buttons' names. */
    setupSizes: Record<'width' | 'ringSize' | 'wrist', { label: string; less: string; more: string }>
    /** The setup's choices (ticket 0597): a Fringe earring's style and a Band's Fit, each a label and its options. */
    picks: { fringeStyle: { label: string; options: Record<FringeStyle, string> }; fit: { label: string; options: Record<BandFit, string> } }
    /** The Earrings', Rings' and Bands' names by Starter id (tickets 0597, 0633): a plain key per Starter, checked in
     * every language by a test (ADR 0078); a Shape is named by its Frame shape. */
    options: Record<string, string>
    /** A Ring size's Size system, a view of the one size: EU (the inside round in mm) or US. */
    sizeSystem: { label: string; eu: string; us: string }
    /** Under Design once a choice has turned the design off ("The design is made for V fringe."). */
    designOffChoiceNote: string
    /** A Fringe earring's counts: one earring's beads and the pair's. */
    beadsEach: PluralForms
    forPair: PluralForms
    /** A Ring's Estimated size, with {inside} and {width} in mm, and its rows round the band. */
    ringEstimate: string
    rowsRound: PluralForms
    /** A Band's rows, and the room left for its clasp, with {clasp} as "1.5 cm". */
    bandRows: PluralForms
    claspLeft: string
    /** A Kaleidocycle's Frame is one face of its piece (ticket 0876): "one face of 4: 6 of 24 triangles", its count "810
     * beads a face", the whole piece's "3 240 for the whole piece", and the Info button saying what the counts cover. */
    faceOfPiece: string
    beadsFace: PluralForms
    forPiece: PluralForms
    /** The whole piece's 15/0s, their own bead size (ticket 0877). */
    smallForPiece: string
    faceInfoLabel: string
    faceInfo: string
    /** A Star's count is the whole star, its back beaded as the face's mirror (ticket 0875): "245 beads, front and back". */
    beadsFrontBack: PluralForms
    /** The folded row over Name and the Layer settings in a Starter's setup (ticket 0952), its values beside it. */
    beadsAndTechnique: string
  }
  /** The save box (ticket 148; SaveBox and SaveStates cards). */
  saveBox: {
    exportButton: string
    /** The label row: the library's save state on this device. */
    failedState: string
    menuPng: string
    menuPdf: string
    formatsHint: string
    /** While an export is drawn (Loading card): what is happening, to which Project. */
    makingPng: string
    makingPdf: string
    /** The one toast once any file reached the device, a Project file, PNG or PDF (ticket 0859), with {file}, saying
     * where by its route (ticket 1139): a download, the share sheet, or written into a picked or Linked file. */
    savedFile: { downloaded: string; shared: string; written: string }
    /** The action of a file whose share needs a fresh tap (iPhone, iPad; ticket 306). */
    readySave: string
    /** The Export menu's last row and its modal (NameOnExports card). */
    nameOnExports: string
    changeName: string
    addName: string
    yourName: string
    nameHint: string
    saveName: string
    cancelName: string
    /** The toast of a file whose share needs a fresh tap, with {file}, before its Save action (ticket 0859). */
    readyToSave: string
  }
  /** The save ring (SaveReminder card, ticket 0796): its label and Tooltip, and what a screen reader hears. */
  saveReminder: {
    label: string
    body: string
    count: string
    lastFile: string
    noFile: string
    announce: string
    /** The label's count beside "Save Project file" (ticket 0858): "89 beads since the last file". */
    since: PluralForms
    /** In place of the count while the Project has never had a file (ticket 0987): why to save. */
    noFileWhy: string
  }
  /** Import file and Save library to a file, in the Projects library (tickets 0859, 1313). */
  transfer: {
    exportLibraryButton: string
    importLabel: string
    /** The toast when several Projects came in (ticket 1313); `{count}`. */
    importedLabel: string
    /** The toast when one Project came in: `{name}`. A file's Motifs follow as `importedMotifs`. */
    importedOne: string
    importedMotifs: PluralForms
    /** The veil while a file is dragged over the app. */
    dropTitle: string
    dropLine: string
    /** Why a picked file didn't open (ticket 0859): not a Project file, a picture, a damaged Project file. */
    notProjectFile: string
    pictureFile: string
    damagedFile: string
  }
  /** The question an import asks about a Project the library already holds (ticket 1308, ADR 0105). */
  importClash: {
    title: string
    mine: string
    file: string
    updated: string
    beads: string
    newer: string
    replace: string
    keep: string
    copy: string
    applyAll: string
    replaceNewer: string
    confirm: string
    replacedToast: string
    identicalToast: string
  }
  /** Importing while a Project is open: what came in is in the library, and the question is whether to open it
   * (tickets 154, 0860). `{imported}` is the Project that would open. */
  importSwitch: {
    title: string
    /** `{current}` and `{imported}` are Project names. */
    messageOne: string
    /** `{count}` Projects came in; `{current}` is the open Project. */
    messageMany: string
    /** The open Project's last save didn't get through. */
    unsavedMessage: string
    switchButton: string
    /** Opens the import without saving first. */
    openUnsavedButton: string
    saveButton: string
    /** One Project whose name `{taken}` the library already had, so it came in as `{imported}` (ticket 0860). */
    messageTaken: string
    /** `{count}` Projects came in, and some names were taken. */
    messageManyTaken: string
  }
  /** A pick in the Projects library asks only when the last save failed (ticket 0860); its message is
   * importSwitch.unsavedMessage. */
  switchProject: {
    title: string
    saveButton: string
    switchWithoutButton: string
  }
  deleteAll: {
    button: string
    confirmTitle: string
    confirmMessage: string
    confirmButton: string
    cancelButton: string
  }
}
