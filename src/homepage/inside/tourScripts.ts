import type { InsideRowId } from '../../i18n/translations'
import type { Hand } from './hand'
import type { ReferencePlace } from '../../domain/referenceImage'
import { addedColorId } from '../../domain/palette'
import { watch } from 'vue'
import { TECHNIQUES } from '../../domain/weave'
import { firstFrameId } from '../../domain/layerRecord'
import { DEMO_COLORS, DEMO_CUFF, DEMO_CUFF_AXES, DEMO_EDIT_BEADS, DEMO_FIRST_STRIP, DEMO_FRAME, DEMO_MIRROR_STRIP, DEMO_RING_AXES, DEMO_TOOLBOX_BEADS, DEMO_STARTER, DEMO_TECHNIQUE, PEACOCK_COLORS, type DemoColor, type DemoFrame } from './demoProjects'
import { balloonFile } from './balloon'
import { PEACOCK_CUFF } from './peacock'
import { peacockFile } from './peacockPicture'
import { SWATCH_IDS, beadsOn, cornersOf, pickColor, pressSelectionBar } from './handSteps'
import { eyeByHand, eyeTrace, pupilMiddle, ringGroundFills, traceStart, wholeDrawing, type TraceStep } from './peacockTrace'

// Each row picks up where the one before it left the editor.

/** `family` is the color family whose filter brings the code into the list, which shows the catalog's first colors
 * only. */
interface CatalogPick {
  code: string
  family: string
}

/** Added to the Palette first unless it is there already. Adding leaves the paint color as it was, so the swatch is
 * what makes it the paint color. */
async function catalogSwatch(hand: Hand, { code, family }: CatalogPick): Promise<() => Element | undefined> {
  const row = () => hand.root.querySelector(`[data-testid="bead-color"][data-code="${code}"]`)
  await hand.find('bead-colors-count')
  if (!row()) {
    const filter = () => hand.root.querySelector<HTMLElement>(`[data-testid="bead-colors-family"][data-value="${family}"]`)
    // A narrow popover folds its filters behind their button.
    if (!filter()?.offsetParent) await hand.press('bead-colors-filters-toggle')
    await hand.press(filter)
    await present(hand, row)
  }
  if (!row()?.hasAttribute('data-held')) await hand.press(row)
  return () => {
    const hex = Object.entries(hand.canvas.activeProject.value?.paletteCodes ?? {}).find(([, each]) => each.code === code)?.[0]
    return hex ? (hand.root.querySelector(`[data-testid="palette-swatch"][data-color-id="${addedColorId(hex)}"]`) ?? undefined) : undefined
  }
}

/** From a bead to the next, in ms: quicker than one drawn by hand, as the line is there to follow. */
const TRACE_MS = 70

/** Of the cuff's eye, before the rest of the feather appears at once: Reference image shows the tracing, not all of
 * it (about 15 s a row). @internal Its test counts the beads stroked by hand. */
export const TRACED_BY_HAND = 16

/** `ms` is a bead's time, the hand's own pace unless given. The tool is pressed only when it changes. */
async function draw(hand: Hand, frame: DemoFrame, steps: readonly TraceStep[], ms?: number): Promise<void> {
  let tool: 'paint' | 'fill' | undefined
  const take = async (next: 'paint' | 'fill') => {
    if (tool !== next) await hand.press(`pill-tool-${next}`)
    tool = next
  }
  for (const { part, strokes, fills } of steps) {
    if (strokes.length > 0) await take('paint')
    await pickColor(hand, PEACOCK_COLORS[part])
    for (const stroke of strokes) await hand.stroke(beadsOn(frame, stroke), ms)
    if (fills.length > 0) await take('fill')
    for (const press of fills) await hand.stroke(beadsOn(frame, [press]))
  }
}

/** No ghost move and no wait. */
async function paintAtOnce(hand: Hand, frame: DemoFrame, steps: readonly TraceStep[]): Promise<void> {
  // Through the handlers a press reaches, not the controls: nothing is pressed, as the ghost doesn't move.
  hand.canvas.selectModes.onSelectTool('paint')
  for (const { part, strokes } of steps) {
    hand.canvas.toolAndColor.onSelectColor(SWATCH_IDS[PEACOCK_COLORS[part]])
    for (const stroke of strokes) hand.lay(beadsOn(frame, stroke))
  }
  await hand.frame()
}

/** The middle one. */
const CUFF_TRACE_STRIP = 1

/** How long a row holds what it shows, in ms. Every wait of a script is one of these. @internal Its test checks the
 * scripts wait by these alone. */
export const HOLD = {
  /** Its Tooltip shown, before it is pressed. */
  setFrame: 1440,
  /** Each one, the panel shut. */
  technique: 1380,
  /** After the three beads, before Undo. */
  undo: 600,
  /** Open, before the ghost moves. */
  toolbox: 720,
  /** Converted, then its found colors. */
  convertPicture: 1800,
  convertColors: 2400,
  letters: 1440,
  starterScroll: 1680,
  /** The first five passes slower, then quicker; then a rest, the cuff's other rows left undone. */
  rowDoneSlow: 840,
  rowDoneQuick: 288,
  rowProgressRest: 2880,
  beadsNeeded: 7200,
  exports: 4560,
  savedProjects: 3840,
} as const
const ROW_DONE_SLOW = 5

/** Of the cuff's rows, before the tour rests. @internal Its browser test checks the tour ends there. */
export const ROW_DONE_PASSES = 10
/** A matte purple. Not an opaque one such as DB660: the catalog draws those in their family's color, which Miyuki's
 * Palette holds from the start, so the list reads them In Palette and adds nothing. */
const PUPIL_COLOR: CatalogPick = { code: 'DB799', family: 'Purple' }

/** The eye's blue: a recent color since the first row, and bright on the band's deep green. */
const TOOLBOX_COLOR: DemoColor = 'B'

function toolboxColor(hand: Hand, color: DemoColor) {
  return () => [...hand.root.querySelectorAll('[data-radial-item^="recent-"]')].find((item) => item.getAttribute('aria-label')?.toLowerCase().includes(DEMO_COLORS[color]))
}

/** Opened if it isn't, and closed after `work`. */
async function inFramePopover(hand: Hand, work: () => Promise<void>): Promise<void> {
  if (!hand.root.querySelector('[data-testid="frame-popover"]')) await hand.press('margin-frame-tools')
  await work()
  if (hand.root.querySelector('[data-testid="frame-popover"]')) await hand.press('margin-frame-tools')
}

/** From the Frame's settings popover, answered Remove Frame: the button may start on Merge into Canvas. */
async function removeFrame(hand: Hand): Promise<void> {
  await hand.press('margin-frame-tools')
  await hand.press('margin-frame-tools-remove')
  await hand.press('confirm-modal-more')
  await hand.press('confirm-modal-choice-remove')
  await hand.press('confirm-modal-confirm')
}

function foldHeader(hand: Hand, testid: string) {
  return () => hand.root.querySelector(`[data-testid="${testid}"] [aria-expanded]`)
}

/** The one that opens its list. */
function pickerButton(hand: Hand, testid: string) {
  return () => hand.root.querySelector(`[data-testid="${testid}"] .panel-picker__button`) ?? hand.root.querySelector(`[data-testid="${testid}"]`)
}

/** Once its list is open. */
function techniqueOption(hand: Hand, technique: string) {
  return () => hand.root.querySelector(`.panel-picker__option[data-value="${technique}"]`)
}

export const TOUR_SCRIPTS: Record<InsideRowId, (hand: Hand) => Promise<void>> = {
  /** One eye by hand, a Selection round the band becomes the Frame, then Fill makes its ground, either side of the
   * eye. */
  async canvas(hand) {
    await draw(hand, DEMO_FRAME, eyeByHand(DEMO_FIRST_STRIP))
    await hand.press('pill-tool-select')
    await hand.drag(...cornersOf(DEMO_FRAME))
    await hand.hover('context-bar-frame', HOLD.setFrame)
    await pressSelectionBar(hand, 'frame', () => hand.canvas.selectModes.onFrameFromSelection())
    await hand.press('pill-tool-fill')
    await pickColor(hand, 'E')
    for (const press of ringGroundFills(DEMO_FIRST_STRIP)) await hand.stroke(beadsOn(DEMO_FRAME, [press]))
  },
  /** From its chip in the sheet's band, each of the others in turn and back to peyote, each held a moment so the
   * beads show how they sit. */
  async techniques(hand) {
    for (const technique of [...TECHNIQUES.filter((each) => each !== DEMO_TECHNIQUE), DEMO_TECHNIQUE]) {
      // Where a longer Technique's name has taken the chip off the band, the change is made as the chip would make it.
      if (hand.root.querySelector('[data-testid="margin-technique-picker"]')) {
        await hand.press(pickerButton(hand, 'margin-technique-picker'))
        await hand.press(techniqueOption(hand, technique))
      } else hand.canvas.frameFlow.setTechnique(technique, firstFrameId(hand.canvas.activeProject.value))
      await hand.wait(HOLD.technique)
    }
  },
  async editing(hand) {
    await hand.press('pill-tool-paint')
    await pickColor(hand, 'D')
    await hand.stroke(beadsOn(DEMO_FRAME, DEMO_EDIT_BEADS))
    await hand.wait(HOLD.undo)
    await hand.press('strip-undo')
  },
  /** Both ways to open it. A still hold: its hairline, the ring at the lift, a recent color, three beads painted in
   * it. Then a right click: the ring at once, Undo in it (the ring stays), and a press in its hole closes it. */
  async toolsAtPointer(hand) {
    const ring = hand.canvas.radialToolbox
    const beads = beadsOn(DEMO_FRAME, DEMO_TOOLBOX_BEADS)
    await hand.openToolbox(beads[0]!, 'hold')
    await hand.wait(HOLD.toolbox)
    await pickInToolbox(hand, () => hand.press(toolboxColor(hand, TOOLBOX_COLOR)), () => ring.pickRecent(DEMO_COLORS[TOOLBOX_COLOR]))
    await hand.stroke(beads)
    await hand.wait(HOLD.undo)
    await hand.openToolbox(beads.at(-1)!, 'click')
    await hand.wait(HOLD.toolbox)
    await pickInToolbox(hand, () => hand.press('radial-undo'), () => ring.undo())
    await hand.wait(HOLD.undo)
    await hand.closeToolbox()
  },
  /** Its band is cut into strips an eye long: the eye drawn again in the second strip, and the ring has it all
   * round. */
  async mirror(hand) {
    await repeatAlong(hand, DEMO_RING_AXES)
    await draw(hand, DEMO_FRAME, eyeByHand(DEMO_MIRROR_STRIP))
  },
  /** The picture is handed over as a dropped one; left again with nothing made. */
  async convert(hand) {
    const picture = await balloonFile()
    // New Project's form, which holds Convert image, would empty the demo: the picture is handed over as a drop would.
    hand.canvas.convertImage.onPicture(picture)
    // The picture lands on the Crop step: the beads, then the colors found, then out.
    await hand.press('convert-step-background')
    await hand.wait(HOLD.convertPicture)
    await hand.press('convert-step-colorByColor')
    await hand.wait(HOLD.convertColors)
    await hand.press('convert-close')
    if (await present(hand, 'leave-converter-modal')) await hand.press('confirm-modal-confirm')
  },
  /** The band's Frame is removed first. A ring the same size as the band, it lands where the band was. */
  async starters(hand) {
    await closeMirror(hand)
    await removeFrame(hand)
    await hand.press('strip-project')
    await hand.press('frame-from-starter')
    await hand.press('starter-category-rings')
    await hand.press(`starter-card-${DEMO_STARTER}`)
    await hand.scroll(() => hand.root.querySelector('[data-testid="panel-body"]'), 240, HOLD.starterScroll)
    await hand.press('create-starter-project')
  },
  /** The Starter's ring Frame is removed and the cuff's made in its place; a picture of the feather lands smaller
   * than it and is grown to fit, then the start of an eye is traced by hand and the rest appears at once. */
  async reference(hand) {
    await removeFrame(hand)
    await hand.press('pill-tool-select')
    await hand.drag(...cornersOf(DEMO_CUFF))
    await pressSelectionBar(hand, 'clear', () => hand.canvas.onClearSelection())
    // The Starter's ring is all there is on the Canvas, so Delete asks first.
    if (await present(hand, 'delete-all-modal')) await hand.press('confirm-modal-confirm')
    await pressSelectionBar(hand, 'frame', () => hand.canvas.selectModes.onFrameFromSelection())
    await growReference(hand, await peacockFile())
    // Picking the color takes Paint from Select, so Paint needs no press of its own.
    const start = traceStart(eyeTrace(PEACOCK_CUFF, CUFF_TRACE_STRIP)[0]!, TRACED_BY_HAND)
    await pickColor(hand, PEACOCK_COLORS[start.part])
    for (const stroke of start.strokes) await hand.stroke(beadsOn(DEMO_CUFF, stroke), TRACE_MS)
    await paintAtOnce(hand, DEMO_CUFF, wholeDrawing(PEACOCK_CUFF))
  },
  /** A catalog purple in the middle line of each eye's pupil, from the left as the cuff lies. */
  async colors(hand) {
    await hand.press('pill-tool-paint')
    await hand.press('pill-color')
    await hand.press('add-color-button')
    await hand.press(await catalogSwatch(hand, PUPIL_COLOR))
    if (hand.root.querySelector('[data-testid="color-popover"]')) await hand.press('color-popover-close')
    for (let strip = DEMO_CUFF_AXES; strip >= 0; strip--) await hand.stroke(beadsOn(DEMO_CUFF, pupilMiddle(strip)))
  },
  async letters(hand) {
    // Letters leaves the foot where the sheet is narrow: turned on as its switch would turn it.
    if (hand.root.querySelector('[data-testid="margin-letters"]')) await hand.press('margin-letters')
    else hand.canvas.exportFlow.onSetLetters(true, firstFrameId(hand.canvas.activeProject.value))
    await hand.wait(HOLD.letters)
  },
  /** Only the first rows: too many to show them all. */
  async rowProgress(hand) {
    for (let step = 0; step < ROW_DONE_PASSES; step++) {
      const next = hand.root.querySelector('[data-testid="margin-progress-next"]')
      if (!next || next.getAttribute('aria-disabled') === 'true' || (next as HTMLButtonElement).disabled) break
      await hand.press('margin-progress-next')
      await hand.wait(step < ROW_DONE_SLOW ? HOLD.rowDoneSlow : HOLD.rowDoneQuick)
    }
    await hand.wait(HOLD.rowProgressRest)
  },
  async beadsNeeded(hand) {
    await inFramePopover(hand, async () => {
      // Folded in the popover until it is opened.
      if (!hand.root.querySelector('[data-testid="quantity-row"]')) await hand.press(foldHeader(hand, 'bead-quantities'))
      await hand.hover('bead-quantities', HOLD.beadsNeeded, 'start')
    })
  },
  /** Shown and not downloaded. */
  async exports(hand) {
    await hand.press('strip-project')
    await hand.press('project-export')
    await hand.hover('export-pdf', HOLD.exports)
    await hand.press('strip-project')
  },
  async savedProjects(hand) {
    await hand.press('strip-menu')
    await hand.press('menu-saved-projects')
    await hand.wait(HOLD.savedProjects)
    await hand.press('strip-menu')
  },
}

/** Applied at once no ring is shown, so the hand does what the item does through the handler it reaches (`run`), as
 * `pressSelectionBar` does. */
async function pickInToolbox(hand: Hand, pick: () => Promise<unknown>, run: () => void): Promise<void> {
  if (!hand.instant) {
    await pick()
    return
  }
  run()
  await hand.wait(0)
}

/** Its own button where the band has room for it (`full`), else the Frame tools menu that holds it (`narrow`, bare). */
async function mirrorWholeFrame(hand: Hand): Promise<void> {
  if (hand.root.querySelector('[data-testid="margin-mirror-frame"]')) {
    await hand.press('margin-mirror-frame')
    return
  }
  await hand.press('margin-frame-tools')
  await hand.press('margin-frame-tools-mirror')
}

/** The axis that cuts a piece along its length: on Ring's turned Canvas the Frame's rows run along the piece, and
 * the Mirror names its axes by the Frame's rows and columns. */
const ALONG = 'topBottom'
/** Kept off: it would cut the piece across its width. */
const ACROSS = 'leftRight'

function axisOn(hand: Hand, axis: string): boolean {
  return !!hand.root.querySelector(`[data-testid="mirror-bar-chip-${axis}"]`)?.classList.contains('mirror-bar__chip--on')
}

function axesAlong(hand: Hand): number {
  return Number(hand.root.querySelector(`[data-testid="mirror-bar-${ALONG}-value"]`)?.textContent?.trim())
}

/** `axes` cut the piece along its length into strips. */
async function repeatAlong(hand: Hand, axes: number): Promise<void> {
  await mirrorWholeFrame(hand)
  await hand.press('mirror-bar-mode-repeat')
  await hand.find('mirror-bar-chips')
  if (!axisOn(hand, ALONG)) await hand.press(`mirror-bar-axis-${ALONG}`)
  if (axisOn(hand, ACROSS)) await hand.press(`mirror-bar-axis-${ACROSS}`)
  for (let presses = 0; presses < 8 && axesAlong(hand) !== axes; presses++) await hand.press(`mirror-bar-${ALONG}-${axesAlong(hand) < axes ? 'more' : 'fewer'}`)
}

/** The Tool pill's Mirror tile brings its bar back while another tool is in hand. */
async function closeMirror(hand: Hand): Promise<void> {
  if (!hand.root.querySelector('[data-testid="mirror-bar-close"]')) await hand.press('pill-tool-mirror')
  await hand.press('mirror-bar-close')
}

/** Waits a few frames for it. */
async function present(hand: Hand, target: string | (() => Element | null)): Promise<boolean> {
  const there = () => (typeof target === 'string' ? hand.root.querySelector(`[data-testid="${target}"]`) : target())
  for (let frames = 0; frames < 10; frames++) {
    if (there()) return true
    await hand.frame()
  }
  return false
}

/** Of the Frame's width, before the ghost makes it fit. */
const REFERENCE_LANDS_AT = 0.7

/** Grown from its bottom-right corner, as a drag would. It is made smaller the moment it lands, so it never shows at
 * its fit first. */
async function growReference(hand: Hand, picture: File): Promise<void> {
  const flow = hand.canvas.referenceImage
  let fit: ReferencePlace | undefined
  const landing = watch(() => flow.image, (image) => {
    if (!image) return
    landing()
    fit = image.place
    flow.commit(smallerFrom(image.place, image.picture.height / image.picture.width))
  }, { flush: 'sync' })
  try {
    await hand.pressWith('strip-reference-image', () => flow.pick(picture, 'strip'))
  } finally {
    landing()
  }
  if (!fit) return
  await hand.find('reference-adjust')
  const corner = await hand.find(() => [...hand.root.querySelectorAll('.reference-adjust__corner')].at(-1))
  const from = hand.middleOf(corner)
  await hand.moveTo(from)
  const box = corner.closest('[data-testid="reference-adjust"]')!.getBoundingClientRect()
  const grow = 1 / REFERENCE_LANDS_AT - 1
  // The picture turns with Ring's Canvas, so its bottom-right corner is another on screen: it is dragged out from the
  // middle.
  const out = { x: Math.sign(from.x - (box.left + box.width / 2)), y: Math.sign(from.y - (box.top + box.height / 2)) }
  await hand.moveTo({ x: from.x + out.x * box.width * grow, y: from.y + out.y * box.height * grow })
  flow.commit(fit)
}

/** Its top-left stays: a place is held by its middle. `heightPerWidth` is the picture's height over its width. */
function smallerFrom(place: ReferencePlace, heightPerWidth: number): ReferencePlace {
  const width = place.width * REFERENCE_LANDS_AT
  const less = place.width - width
  return { ...place, width, x: place.x - less / 2, y: place.y - (less * heightPerWidth) / 2 }
}
