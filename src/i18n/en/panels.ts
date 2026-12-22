import type { Translated } from '../translated'

/** A Technique setting's words. */
export interface SettingWords {
  label: string
  less: string
  more: string
  value: string
  body?: string
  locked: string
  /** {count} is the new value. */
  changed: string
  /** The value where room is short: the margin's title block. */
  short: string
  /** The name of the Info button that holds `body`. */
  infoLabel?: string
}

/** Open to a new Technique's key: `registryNames.test.ts` checks that each has a name in every language. */
const techniques: Readonly<Record<string, string>> = {
  loom: 'Loom',
  peyote: 'Peyote',
  brick: 'Brick stitch',
}

/** Open to a new setting's key, checked by the same test. */
const weaveSettings: Readonly<Record<string, SettingWords>> = {
  peyoteDrop: {
    label: 'Drop',
    less: 'Fewer beads in each stitch',
    more: 'More beads in each stitch',
    value: 'Beads in each stitch',
    body: 'How many beads each stitch carries: 1 for plain peyote, 2 for two-drop.',
    locked: 'Rows are marked done. Reset progress to change the Drop.',
    changed: 'Drop changed to {count}',
    short: '{count}-drop',
    infoLabel: 'What Drop does',
  },
  brickDrop: {
    label: 'Drop',
    less: 'Fewer beads in each stitch',
    more: 'More beads in each stitch',
    value: 'Beads in each stitch',
    body: 'How many beads each stitch carries: 1 for plain brick stitch, 2 for two-drop.',
    locked: 'Rows are marked done. Reset progress to change the Drop.',
    changed: 'Drop changed to {count}',
    short: '{count}-drop',
    infoLabel: 'What Drop does',
  },
}

export const panels = {
  panels: {
    /** The steps use Apple's own names. */
    install: {
      title: 'Install app',
      iosShare: 'Tap Share',
      iosAdd: 'Choose Add to Home Screen',
      macFile: 'Open the File menu',
      macAdd: 'Choose Add to Dock',
      ownLibrary: 'The installed app starts with an empty Project library of its own. Export library first, then use Import file in the app.',
    },
    back: 'Back',
    menu: {
      projects: 'Projects',
      preferences: 'Preferences',
      input: 'Input',
      pen: 'Pen',
      mouse: 'Mouse',
      writingHand: 'Writing hand',
      right: 'Right',
      left: 'Left',
      help: 'Help',
      about: 'About',
      version: 'Version',
      deleteAll: 'Delete all Projects',
      coffee: 'Buy me a coffee',
      themeLight: 'Light',
      themeDark: 'Dark',
      tooltipDeleteAll: 'Move every Project to Recently deleted.',
      tooltipProjectsLibrary: 'Open, rename or delete a Project, or import a file.',
      tooltipToolsPosition: 'Put the tools on the left, right, top or bottom.',
      tooltipHomepage: 'Open the openbeads website.',
      tooltipEditor: 'Open the editor.',
      tooltipSource: 'Read the code on GitHub.',
      tooltipCoffee: "Support the developer. It's the only way to keep everything in the app free.",
      deleteAllTitle: { one: 'Delete {count} Project?', other: 'Delete all {count} Projects?' },
      deleteAllMessage: 'Every Project moves to Recently deleted and is deleted for good after 7 days. Export them to a Project file if you want to keep copies.',
      deleteAllConfirm: 'Delete all Projects',
      deleteAllAndSave: 'Delete and export all to a Project file',
      sendFeedback: 'Send feedback',
      reportTranslation: 'Report a translation problem',
      countOpens: 'Count app opens',
      countOpensInfo: 'What counting opens does',
      countOpensBody: 'Once a day the app tells openbeads it was opened, with its version and nothing that says who you are.',
      /** When the browser sends Global Privacy Control. */
      countOpensBlocked: 'Your browser asks sites not to track it, so the app counts nothing.',
    },
    project: {
      rename: 'Rename {name}',
      renameAction: 'Rename',
      clear: 'Clear all beads',
      tooltipClear: 'Empty every bead of this Project and turn Row progress off.',
      nameRequired: 'A Project needs a name.',
      notSaved: 'Not saved. {reason}',
      saveRefused: 'This browser refused the save.',
      bead: 'Bead',
      canvas: 'Canvas',
      whiteInContrast: 'The Canvas stays white in high contrast.',
      exportHeading: 'Export',
      exportPng: 'PNG',
      exportPdf: 'PDF',
      /** As the Export panel, notices and keys help say it; the Project panel says `saveProject`. */
      saveFile: 'Export Project file',
      saveFileAs: 'Export Project file as…',
      saveProject: 'Save Project file',
      saveProjectAs: 'Save Project file as…',
      deleteThis: 'Delete Project',
      cancel: 'Cancel',
      save: 'Save',
      tooltipRename: "Change this Project's name.",
      tooltipDelete: 'Move this Project to Recently deleted.',
      titleLabel: 'Project',
      nameLabel: 'project name:',
      makerLabel: 'maker:',
      savedLocal: 'Saved in this browser',
      notSavedYet: 'Not saved yet',
      /** Whether the Project file holds every bead. */
      savedDevice: 'Saved on this device',
      /** For screen readers. */
      notSavedDevice: 'Not saved on this device',
      addMaker: 'Add your name for exports',
      changeMaker: "Change the maker's name",
      beadBrand: 'Brand',
      beadType: 'Type',
      beadSize: 'Size',
      openedToast: 'Now in “{name}”.',
    },
  },
  techniques,
  weaveSettings,
  layerSettings: {
    frameHeading: 'Settings',
    background: 'Background',
    /** The Canvas section's header while a Frame is on the Canvas. */
    canvasOutsideFrame: 'Canvas, outside the Frame',
    /** {canvas} and {frame} each name a Technique or a Bead. */
    frameStays: 'The Canvas is {canvas} now. The Frame stays {frame}.',
    changeFrameToo: 'Change the Frame too',
    openFrame: 'Open Frame',
  },
}

export type PanelsTranslations = Translated<typeof panels>
