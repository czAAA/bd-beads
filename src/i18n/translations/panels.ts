import type { PluralForms } from '../plural'

/** A Technique setting's words (tickets 0624, 0626): its name, its two buttons, its number's name for screen readers,
 * its hover text where it has one, why it is locked while rows are done and what is read out once it changed. */
export interface SettingWords {
  label: string
  less: string
  more: string
  value: string
  body?: string
  locked: string
  /** `{count}` is the new value. */
  changed: string
  /** The value in a word or two where room is short, the margin's title block (ticket 0698): `{count}` is the value. */
  short: string
  /** The Info button's name beside the label, where `body` is its help (ticket 0844): "What Drop does". */
  infoLabel?: string
}

/** The Menu and Project panels, the Techniques and their settings, Layer settings. */
export interface PanelsTranslations {
  /** The Menu and Project panels (spec 0440, ticket 443). */
  panels: {
    /** Install app (ticket 1385): the Menu's row and its Subpanel, the steps under Apple's own names. */
    install: {
      title: string
      iosShare: string
      iosAdd: string
      macFile: string
      macAdd: string
      ownLibrary: string
    }
    /** The Back arrow of a Subpanel (spec 0478). */
    back: string
    menu: {
      projects: string
      preferences: string
      input: string
      writingHand: string
      right: string
      left: string
      pen: string
      mouse: string
      help: string
      about: string
      version: string
      deleteAll: string
      coffee: string
      themeLight: string
      themeDark: string
      tooltipDeleteAll: string
      tooltipProjectsLibrary: string
      tooltipToolsPosition: string
      tooltipHomepage: string
      tooltipEditor: string
      tooltipSource: string
      tooltipCoffee: string
      /** Delete all Projects? with the count (ticket 0984). */
      deleteAllTitle: PluralForms
      deleteAllMessage: string
      deleteAllConfirm: string
      deleteAllAndSave: string
      /** Help's Send feedback row and the link under it that open the Feedback sheet (tickets 0700, 1144). */
      sendFeedback: string
      reportTranslation: string
      /** About's switch for the day's count of app opens (ticket 1209): its name, Info button, what it does, and what it
       * says when the browser sends Global Privacy Control. */
      countOpens: string
      countOpensInfo: string
      countOpensBody: string
      countOpensBlocked: string
    }
    project: {
      rename: string
      renameAction: string
      clear: string
      tooltipClear: string
      nameRequired: string
      notSaved: string
      saveRefused: string
      bead: string
      canvas: string
      whiteInContrast: string
      exportHeading: string
      exportPng: string
      exportPdf: string
      /** Save and Save as (ADR 0090, ticket 0796): the actions' names, as the Export panel, notices and keys help say them. */
      saveFile: string
      saveFileAs: string
      /** The Project panel's own words for the two (ticket 1373): its head is about saving. */
      saveProject: string
      saveProjectAs: string
      deleteThis: string
      cancel: string
      save: string
      tooltipRename: string
      tooltipDelete: string
      titleLabel: string
      nameLabel: string
      makerLabel: string
      savedLocal: string
      notSavedYet: string
      /** The Project file's state in the Project panel's head: its tick or cross says whether it holds every bead. */
      savedDevice: string
      /** What a screen reader hears for that row with the cross. */
      notSavedDevice: string
      addMaker: string
      changeMaker: string
      beadBrand: string
      beadType: string
      beadSize: string
      /** Said under 1024px, where the strip shows no name, when a Project opens from the library (ticket 0986). */
      openedToast: string
    }
  }
  /** The Techniques' names, by each Technique's name key (ADR 0078): open, so a new Technique is its entry and its strings;
   * `registryNames.test.ts` checks every key is in every language. */
  techniques: Readonly<Record<string, string>>
  /** A Technique setting's words, by its label key (ADR 0078, ticket 0624): open like `techniques`, so a new setting is
   * its entry and its strings; `registryNames.test.ts` checks every key is in every language. */
  weaveSettings: Readonly<Record<string, SettingWords>>
  /** A layer's Layer settings (ADR 0079, ticket 0670): the Frame panel's section heading, and the Background row's label
   * in every layer's. */
  layerSettings: {
    frameHeading: string
    background: string
    /** The Project panel's Canvas section header while a Frame is on the Canvas (ticket 0935), as label style writes it. */
    canvasOutsideFrame: string
    /** The toast after a change of the Canvas's Technique or Bead leaves the Frame on another (ticket 0935); its two
     * text actions, the Frame panel's own change and the Frame panel on its settings. */
    frameStays: string
    changeFrameToo: string
    openFrame: string
  }
}
