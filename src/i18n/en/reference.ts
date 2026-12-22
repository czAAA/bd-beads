import type { ImageRejection } from '../../domain/imageConversion'
import type { ReferenceCorner } from '../../domain/referenceImage'
import type { Translated } from '../translated'

export const reference = {
  referenceImage: {
    name: 'Reference image',
    addTooltip: 'Add a reference image.',
    showTooltip: 'Show reference image.',
    hideTooltip: 'Hide reference image.',
    section: 'reference image',
    /** {state} is `shown` or `hidden`. */
    summary: '{opacity}% · {state}',
    shown: 'shown',
    hidden: 'hidden',
    info: 'PNG, JPEG, GIF or WebP, up to {maxSizeMb} MB. Kept with this Project and in its .openbeads file, never printed. Large pictures are made smaller to fit.',
    add: 'Add reference image',
    facts: '{width} × {height} · {size}',
    kilobytes: '{count} KB',
    opacity: 'Opacity',
    percent: '{count}%',
    replace: 'Replace image',
    remove: 'Remove image',
    removeTitle: 'Remove the reference image?',
    removeMessage: 'The picture is taken off this Project. Your beads stay as they are.',
    removeButton: 'Remove',
    cancelButton: 'Cancel',
    refused: 'This file can\'t be used: {reason}',
    /** Each follows the colon of `refused`. */
    reasons: {
      heic: 'browsers can\'t read HEIC pictures',
      svg: 'SVG pictures can\'t be used',
      unsupportedFormat: 'not a picture',
      tooLarge: 'over {maxSizeMb} MB',
      tooManyPixels: 'too big for this device to open',
      decodeFailed: 'it couldn\'t be read',
    } satisfies Record<ImageRejection, string>,
    preparing: 'Preparing the picture…',
    /** For screen readers. */
    groupName: 'Reference image, {opacity}%, turned {angle}°',
    corners: {
      'top-left': 'Resize from the top-left corner',
      'top-right': 'Resize from the top-right corner',
      'bottom-right': 'Resize from the bottom-right corner',
      'bottom-left': 'Resize from the bottom-left corner',
    } satisfies Record<ReferenceCorner, string>,
    turn: 'Turn',
    turned: 'Turned {angle}°',
    moved: 'Moved',
    resized: 'Resized',
    cropped: 'Picture cropped',
    notSaved: 'Reference image not saved in this browser',
    bar: {
      move: 'Move the picture',
      moveBody: 'Drag to move the reference image.',
      crop: { name: 'Crop', body: 'Hide the parts of the picture you don\'t need. Drag a handle back out to show them again.' },
      more: 'More for the picture',
      close: 'Close',
      over: { name: 'Picture over the beads', body: 'Lays the picture over your beads at its opacity, to compare them. Press again to put it back under.' },
      replace: 'Replace',
      remove: 'Remove',
      /** {size} is as "40×30". */
      sizeBeads: '{size} beads',
      sizeMeasure: '≈ {measure} · shape kept',
    },
    frameAround: {
      name: 'Set Frame around the picture',
      body: 'A {size} Frame where the picture lies.',
      tag: 'new Frame · {size}',
    },
    convert: {
      name: 'Convert to beads',
      body: 'Turns the picture into {size} beads, the size it has on the Canvas.',
      size: 'size',
      sizeInfoName: 'Where the size comes from',
      sizeInfo: 'The picture\'s size on the Canvas. Drag a corner of the picture to change it.',
      measure: '≈ {measure}',
      allSettings: 'All settings',
      button: { one: 'Convert {count} bead', other: 'Convert {count} beads' },
      replaces: { one: 'Replaces {count} bead already there.', other: 'Replaces {count} beads already there.' },
      preview: 'preview',
      /** The form is chosen by {colors}, not {n}. */
      made: { one: '{n} beads made from the picture, {colors} color.', other: '{n} beads made from the picture, {colors} colors.' },
      hidden: 'The picture is hidden: show it from the Canvas strip.',
      tooSmall: 'The picture is too small to bead. Make it bigger first.',
      tooBig: 'Too big to convert here. Use Convert image.',
    },
  },
}

export type ReferenceTranslations = Translated<typeof reference>
