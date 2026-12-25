import type { ReleaseNoteKind } from '../../domain/notesFile'
import type { Translated } from '../translated'

export const homepage = {
  homepage: {
    /** Before " · openbeads" in a search result, in the words people search with. */
    pageTitle: 'Free bead pattern maker: loom, peyote, brick stitch',
    /** For search engines, never drawn. */
    description: 'Free bead pattern maker for loom, peyote and brick stitch. Turn a photo into a bead pattern, count every bead color, mark rows done as you weave. No account.',
    makeFirstProject: 'Make your first Project',
    openEditor: 'Open the editor',
    whatsInside: "What's inside",
    welcome: {
      /** {count} is one of `countWords`. */
      heading: { one: 'A free bead pattern editor that works in {count} technique', other: 'A free bead pattern editor that works in {count} techniques' },
      /** From one up, in the case `heading` asks for. */
      countWords: ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'],
      /** {techniques} lists the Techniques' names. */
      line: '{techniques}.',
      startFromStarter: 'Start from a ready design',
      /** The picture's name for screen readers; {counter} is the counter's words. */
      cuff: 'Peacock feather cuff in peyote, being woven: {counter}',
      promises: {
        free: { name: 'Everything here is free', text: 'No account, no trial. Your work stays in this browser.' },
        picture: { name: 'Start from a picture', text: 'Turn a photo into a bead pattern.' },
        weave: { name: 'Count and weave', text: 'Every color counted; mark rows done as you weave.' },
        export: { name: 'Free export', text: 'PDF and PNG in full quality.' },
      },
    },
    inside: {
      /** {max} is the most colors Convert image makes, {brands} the Color catalogs' names. */
      rows: {
        canvas: { name: 'Canvas and Frame', text: 'Draw anywhere: the Canvas has no edges. A Frame sets the size, the exports and the bead count.' },
        techniques: { name: 'Techniques', text: 'Loom, peyote and brick stitch, each drawn the way its beads sit.' },
        editing: { name: 'Project editing', text: 'Paint, fill, erase, select, copy, paste, undo.' },
        toolsAtPointer: { name: 'Tools at the pointer', text: 'Hold the Canvas, or right-click: tools and colors open where you draw.' },
        mirror: { name: 'Mirror', text: 'Draw one side, the other follows.' },
        reference: { name: 'Reference image', text: 'A picture under the beads: draw a new piece over it.' },
        convert: { name: 'Convert image', text: 'A picture into a bead pattern, in up to {max} colors.' },
        colors: { name: 'Colors built in', text: '{brands}, and a Palette of your own.' },
        letters: { name: 'Letters', text: 'Each color its letter, on the beads and on the chart.' },
        starters: { name: 'Starters', text: 'From the Frame panel: a ready design becomes your Frame.' },
        rowProgress: { name: 'Row progress', text: 'Mark rows done as you weave.' },
        beadsNeeded: { name: 'Beads needed', text: 'Every color counted, in grams too.' },
        exports: { name: 'Exports', text: 'PDF ready to print, PNG ready to share, and the Project file.' },
        savedProjects: { name: 'Saved Projects', text: 'Kept in this browser, on this device.' },
      },
      editor: 'What\'s inside: the editor',
      demo: { ring: 'Ring', heart: 'Heart', bracelet: 'Bracelet' },
      place: '{at} / {count}',
      chapters: { draw: 'Draw', startFrom: 'Start from something', beadColors: 'Real bead colors', weaveKeep: 'Weave and keep' },
      pause: 'Pause',
      play: 'Play',
      openFromHere: 'Open editor from here',
      expand: 'Expand',
      collapse: 'Collapse',
      demoTag: 'Demo',
    },
    sections: { label: 'Sections', welcome: 'Welcome', back: 'Back', next: 'Next', firstBody: 'This is the first section.', lastBody: 'This is the last section.', goTo: 'Go to {section}', moreBelow: 'More below' },
    coffee: { title: 'Help openbeads keep growing', chart: 'Coffee · loom · {columns} × {rows}', text: 'openbeads stays free and fully local, with no ads and no tracking. If it helps your work, you can support its development through Buy Me a Coffee.', button: 'Buy me a coffee', source: 'Open source code' },
    promises: {
      device: { name: 'Every project stays on your device', text: 'Runs in your browser. No account, nothing to install.' },
      offline: { name: 'Works offline', text: 'Once open, it keeps working without a connection.' },
      noAds: { name: 'No ads or tracking', text: 'Nothing is sold to you, and nothing records what you do.' },
      free: { name: 'Free forever', text: 'All you need is free, and nothing is paid for now. Professional extras will come later.' },
      tablets: { name: 'For tablets and pens', text: 'Pen mode, pen hover and big buttons for your finger. On iPad, Android and Windows.' },
      mouse: { name: 'For computers and phones', text: 'With a mouse, right-click for tools and colors where you draw. The wheel scrolls, and with Ctrl or ⌘ it zooms. On a phone, hold the Canvas for them and pinch to zoom.' },
      /** The blanks are the app's own names for its Menu, Help and Keyboard shortcuts. */
      shortcuts: { name: 'Keyboard shortcuts', text: 'Every edit has its own key. Find them all in {menu} → {help} → {shortcuts}.' },
    },
    openSource: { name: 'Open source', text: 'All of openbeads is public under the AGPL-3.0 licence. Read the code, report a bug or suggest a change.' },
    /** The blanks are the app's own names for its Menu and Send feedback. */
    sayHello: { name: 'Say hello', text: "A bug, an idea, a pattern you made: send it to us. It's also in {menu} → {feedback}." },
    /** `arrives` is the chip of a release that waits for Reload. */
    whatsNew: { name: "What's new", history: 'Every change', release: 'Release {version}', arrives: 'Arrives with Reload' },
    plans: {
      heading: 'Three ways to use it',
      why: "Pro isn't open yet. Everything works without an account.",
      youAreHere: 'you are here',
      tiles: [
        { name: 'No account', price: 'Free', meta: 'no sign-up', text: 'Draw, count and weave on this device. Nothing to sign up for.', button: 'Open the editor' },
        { name: 'Free account', price: 'Free', rows: ['Everything in No account', 'Plus your settings, the same on all your devices'] satisfies [string, string], button: 'Create free account' },
        { name: 'Pro', price: 'Price later', text: 'Same as Free account, plus more', button: 'Coming later' },
      ] satisfies [unknown, unknown, unknown],
      /** The stamp on Pro, in capitals there. */
      comingSoon: 'Coming soon',
      free: {
        heading: 'forever free:',
        /** {names} is the Techniques', {brands} and {codes} the Color catalogs', {categories} the Starters'. */
        rows: {
          browser: 'Runs in your browser, and your work stays on your device',
          canvas: 'An open Canvas: draw anywhere, it has no edges',
          techniques: { one: '{count} Technique: {names}', other: '{count} Techniques: {names}' },
          projects: 'As many Projects as you like',
          picture: 'Turn a picture into beads',
          frame: "One Frame per Project, for the piece you'll weave",
          schemas: 'Many patterns in one Project',
          rowProgress: 'Row progress: mark rows done as you weave',
          editor: 'The whole editor: paint, fill, erase, select, copy, paste, undo',
          pdf: 'PDF, ready to print',
          png: 'PNG, ready to share',
          beadsNeeded: 'Beads needed, counted per color, in grams too',
          colors: '{brands} colors built in, {codes} of them',
          file: 'Your Projects as an .openbeads file',
          wordChart: 'Word chart: the pattern written out row by row',
          mirror: 'Mirror: draw one side, the other follows',
          starters: { one: '{count} Starter for {categories}', other: '{count} Starters for {categories}' },
        },
        more: 'More on the way',
        showAll: 'Show all {count}',
      },
      /** For a new visitor: `why` is the Tooltip of the Info button named `info`. */
      alone: { heading: 'Free to use', why: 'An account keeps your settings the same on all your devices; Pro comes later. Everything works without an account.', info: 'About accounts and Pro' },
    },
    /** As "Projects library, 28". */
    library: '{library}, {count}',
    notFound: "There's no page at this address.",
    notFoundHomepage: 'Go to the Homepage',
  },
  releaseNoteKinds: { new: 'New', changed: 'Changed', fixed: 'Fixed' } satisfies Record<ReleaseNoteKind, string>,
}

export type HomepageTranslations = Translated<typeof homepage>
export type InsideRowId = keyof typeof homepage.homepage.inside.rows
export type InsideChapterId = keyof typeof homepage.homepage.inside.chapters
