import type { Translated } from '../translated'

export const canvas = {
  canvas: {
    zoomInLabel: 'Zoom in',
    zoomOutLabel: 'Zoom out',
    zoomResetLabel: 'Fit',
    /** In the Saved Projects list. */
    noFrame: 'no Frame',
    rulersLabel: 'Rulers',
    rotateCanvasLabel: 'Rotate Canvas',
    announceCanvasRotated: 'Canvas rotated',
    canvasColor: {
      label: 'Canvas color',
      pickerLabel: 'Canvas color',
      swatchLabel: '{name}, {n} of {count}',
      names: { studio: 'Studio', stone: 'Stone', pebble: 'Pebble', night: 'Night', ink: 'Ink', slate: 'Slate' },
    },
    /** In pieces around its key chips. */
    hint: {
      scrollOr: 'scroll or',
      spaceKey: 'space',
      dragToMove: 'drag to move',
      scrollToZoom: 'scroll to zoom',
      hand: 'Hand',
      rulers: 'Rulers',
      rightClickForTools: 'right-click for tools',
      holdCanvasForTools: 'hold the Canvas for tools',
      /** On touch, with no key chips, down to `holdForName`. */
      twoFingersToMove: 'two fingers to move',
      pinchToZoom: 'pinch to zoom',
      holdForName: 'hold a button for its name',
    },
    /** A tool's name is set off as `**Name**`; {key} is the save key. */
    firstRun: {
      storage: 'Your Projects are saved only in this browser.',
      paintMouse: 'Click **Paint** or drag to place beads in the chosen color.',
      setFrame: 'Choose **Select**, then set a **Frame** to export or start progress.',
      saveKeys: '{key} or **Save** to save the file on this device.',
      saveTouch: '**Save** to save the file on this device.',
      /** In an Installed app with a library of its own, while it is empty. */
      installed: 'Projects made in the browser stay there. Export library there, then Import file here.',
    },
  },
  rowProgress: {
    enabledLabel: 'Show row progress',
    highlightButton: 'Row highlight',
    resetButton: 'Reset progress',
    resetConfirmTitle: 'Reset progress?',
    resetConfirmMessage: 'Every row marked done is cleared and you start again from the first row. The beads stay. Undo does not bring the marks back.',
    resetConfirmCancel: 'Cancel',
    positionLabel: 'Row',
    previousButton: 'Back a row',
    nextButton: 'Row done',
    finishedLabel: 'Rows marked done',
    stepRound: 'Round {number}',
    stepRow: 'Row {number}',
    /** {number} is as "5&6" or "7–9": the rows a Drop weaves together. */
    stepRows: 'Rows {number}',
    stepStrand: 'Strand {number}',
    /** {from} and {to} are the two base beads the loop joins. */
    stepLoop: 'Loop {number}, base beads {from} and {to}',
    stepPartRound: 'Part {part}, round {number}',
    stepPartRow: 'Part {part}, row {number}',
    stepPartRows: 'Part {part}, rows {number}',
    /** {parts} is as "1–2", down to `stepClose`. */
    stepZip: 'Zip {parts}',
    stepTetra: 'Strip and Tetra {parts}',
    stepPair: 'Mirror pair {parts}, Hinge Pins',
    stepRing: 'Ring: pairs {first} and {second}',
    stepClose: 'Close {parts}',
    ofSteps: 'of {total}',
    stepOfSteps: '· {current} of {total}',
    markedDoneToast: 'This row is marked done. Press Back a row to change it.',
    patternDone: 'Pattern done',
    everyRowDone: 'Every row is done.',
    announcePosition: '{unit} {current} of {total}',
    /** Where a pass holds two rows or more: {rows} is as "1&2" or "7–9". */
    rowsPosition: 'Rows {rows} of {total}',
    /** Which end the current row or strand starts at, for a screen reader (ticket 1512). */
    startsAt: { left: 'Starts at the left', top: 'Starts at the top', right: 'Starts at the right', bottom: 'Starts at the bottom' },
    /** {position} is the counter's words, {start} one of `startsAt`. */
    positionAndStart: '{position}. {start}',
    /** After a move, {beads} is how the row goes on the needle, as "5 A, 2 B": counts and Swatch letters. */
    positionAndBeads: '{position}. {beads}',
    /** Among those {beads}: empty positions one after another. */
    emptyBeads: '{count} empty',
    showRowMarks: 'Show row marks',
    hideRowMarks: 'Hide row marks',
    /** The switch for how many beads of each color come next, on the current row's beads. */
    colorCounts: 'Color counts',
    /** The switch for each of its beads' number in the order they are picked up. */
    beadOrder: 'Bead order',
    /** Why those switches are off. */
    rowMarksHidden: 'Row marks are hidden.',
    /** A press on the needle at the current row, and on the button in its place while the thread shows. */
    showThread: 'Show the thread',
    clearThread: 'Clear the thread',
  },
  removeLine: {
    rowTitle: 'Remove row?',
    columnTitle: 'Remove column?',
    /** {number} is the row's number in the order woven ("5&6" in `finishedRows`); {backTo} is the row Row progress
     * shows after. */
    finishedRow: 'Row {number} is marked done. Removing it moves Row progress back to row {backTo}.',
    finishedRows: 'Rows {number} are marked done. Removing them moves Row progress back to row {backTo}.',
    rowsShift: 'The rows after it shift.',
    acrossRows: {
      one: 'This takes a bead out of {count} row marked done.',
      other: 'This takes a bead out of each of the {count} rows marked done.',
    },
    confirmButton: 'Remove',
    cancelButton: 'Cancel',
  },
}

export type CanvasTranslations = Translated<typeof canvas>
