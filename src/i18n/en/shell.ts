import type { Translated } from '../translated'

export const shell = {
  app: {
    title: 'openbeads',
  },
  form: {
    /** A split button's arrow: opens its other answers. */
    moreOptions: 'More options',
    nameLabel: 'Name',
    beadLabel: 'Bead',
    beadPicker: {
      /** What the form's Bead Info button says. */
      hint: 'Sets size, weight and colors.',
      change: 'Change',
      close: 'Close',
      brand: 'Brand',
      formFactor: 'Form factor',
      size: 'Bead size',
      choose: 'Choose',
    },
    techniqueLabel: 'Technique',
    widthLabel: 'Width',
    heightLabel: 'Height',
    decreaseWidthButton: 'Decrease width',
    increaseWidthButton: 'Increase width',
    decreaseHeightButton: 'Decrease height',
    increaseHeightButton: 'Increase height',
    unitLabel: 'Unit',
    unitBeads: 'beads',
    unitMm: 'mm',
    unitCm: 'cm',
    makerNameLabel: "Maker's name",
    submit: 'Create Project',
    /** Beside an optional field's label. */
    optional: 'optional',
    enterWidth: 'Enter a width.',
    enterHeight: 'Enter a height.',
    enterWholeBeads: 'Enter a whole number of beads.',
    /** Between Create Project and Convert image. */
    or: 'or',
    pickStarter: 'Pick a starter',
    /** The Estimated size when the unit is mm. */
    estimateBeads: '≈ {columns}×{rows} beads',
    /** What a Project left unnamed is called. It ends in its number, as the other free names do. */
    unnamedProject: 'Project {number}',
    techniqueInfo: 'How the beads sit: in a grid on a loom, or offset rows in peyote and brick stitch.',
    techniqueInfoLabel: 'What Technique does',
    beadInfoLabel: 'What Bead does',
  },
  /** For screen readers. */
  a11y: {
    toolsLandmark: 'Tools',
    /** {colors} is `colorsCount`; `progressDone` follows while Row progress is on. */
    projectLabel: '{name}, {columns} by {rows} beads, {colors}',
    canvasLabel: '{name}, Canvas with no Frame, {colors}',
    colorsCount: { one: '{count} color', other: '{count} colors' },
    progressDone: 'row {row} of {total} done',
    closeMessage: 'Close',
    expandPanel: 'Show all',
    collapsePanel: 'Show fewer',
  },
  theme: {
    groupLabel: 'Theme',
    matchDevice: 'Match device',
    light: 'Light theme',
    dark: 'Dark theme',
    contrast: 'High contrast',
  },
  languageSwitcher: {
    ariaLabel: 'Language',
  },
  shell: {
    close: 'Close',
    canvasPlaceholderHint: 'Make one with New Project, open one from the Projects library, or import a file.',
    canvasPlaceholder: 'No Project open yet',
    updateReady: 'Update ready',
    updateReload: 'Reload',
    /** {count} is how many notes "Update ready" leaves out; it has no plural forms. */
    updateMore: "{count} more in What's new",
    /** The dev site's host sign-in. Never "Sign in": that is the openbeads account's alone. */
    accessRunOut: 'Your access to this dev site has run out.',
    renewAccess: 'Renew access',
    /** After `canvasPlaceholderHint`; `canvasPlaceholderPanTouch` on touch. */
    canvasPlaceholderPan: 'Drag the Canvas around while holding Space.',
    canvasDeleted: '“{name}” was deleted.',
    canvasDeletedHint: 'Open another from the Projects library, or make a new one.',
    canvasPlaceholderPanTouch: 'Drag the Canvas around with two fingers.',
  },
  storage: {
    saveFailedMessage:
      "Couldn't save in this browser. Your latest change is only on screen. Free up space in the browser, or export a Project file to keep it.",
    openElsewhere: 'This Project is open in another tab',
    openElsewhereBody: "Changes made here aren't saved while it is open there.",
    openAnotherProject: 'Open another Project',
    keptToast: 'This browser will keep your Projects.',
    libraryUnopened: "The Projects on this device couldn't be opened. Reload to try again.",
    reload: 'Reload',
    workHere: 'Work here instead',
    /** The Project panel's save state. */
    notSavedHere: 'Open in another tab: not saved here',
    toolsOff: 'Off while this Project is open in another tab. Work here instead to draw.',
  },
  header: {
    menuButton: 'Menu',
    homepageItem: 'Homepage',
    editorItem: 'Editor',
    sourceItem: 'Source code',
    projectPanelLabel: 'Project',
    projectButtonNamed: 'Project: {name}',
  },
  size: {
    estimateLabel: 'Estimated size',
    estimateWarning:
      'This is an estimate: bead size × how many beads across and down. Thread, tension and small differences between beads mean the finished work often comes out a little different. Treat it as a guide, not a measurement.',
    /** The Tooltip of the Frame's size controls while Row progress is on. */
    lockedReason: 'Rows are marked done. Reset progress to change the size.',
  },
  opening: {
    didNotOpen: '“{name}” didn\'t open last time.',
    removeButton: 'Remove',
    largeTitle: 'Open “{name}”?',
    /** {count} is in millions. */
    largeMessage: '{count} million beads. Opening may be slow or fail.',
    openAnyway: 'Open anyway',
    cancelButton: 'Cancel',
  },
  /** What an empty field says goes in it: a placeholder, never a value. */
  fields: {
    projectName: 'Project name',
    frameName: 'Frame name',
    feedbackMessage: 'Your message',
    feedbackShown: 'The words as the app shows them',
    feedbackShouldSay: 'The words it should use',
    feedbackCode: 'Catalog code',
    feedbackLooksLike: 'A color name or a hex',
    feedbackNote: 'Anything else',
    feedbackEmail: 'Your email',
    /** Under a name edited in place. */
    tooLong: 'Use {max} characters or fewer.',
  },
}

export type ShellTranslations = Translated<typeof shell>
