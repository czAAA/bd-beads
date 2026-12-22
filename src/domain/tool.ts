export type Tool = 'paint' | 'fill' | 'select' | 'piece' | 'erase' | 'hand'

/** On besides the tool in hand. */
export interface ToolModes {
  /** Pick color from canvas is on. */
  picking?: boolean
  /** A drag moves the Canvas and the bead marker gives way to the grab cursor. */
  spaceHeld?: boolean
  settingFrame?: boolean
  /** A press places the paste's beads. */
  pasteArmed?: boolean
  /** Mirror mode: the Select tool's drag makes the Mirror's Area. */
  markingArea?: boolean
}

export interface ToolCapabilities {
  /** Its Tool pointer is the canvas pointer; none, and the bead marker shows. */
  tool: Tool | undefined
  /** A drag moves the Canvas instead of drawing; Edit Frame takes the drag over it. */
  moves: boolean
  /** The Selection shows its handles, and a Selection cannot start in the margin (ADR 0051). */
  selects: boolean
  /** A press and a drag are read at the nearest bead position wherever the pointer is. */
  selectsAnywhere: boolean
  /** A press off a bead lands on the nearest bead instead of opening a stroke (Fill). */
  nearestOnPress: boolean
  /** The tool cannot place beads in the Frame's margin: `not-allowed` there. */
  blocksMargin: boolean
  /** The pointer is an eyedropper with the color under it. */
  picking: boolean
  /** Over the beads: Space is down. */
  markerHidden: boolean
  /** A drag moves or resizes the Frame, and its handles and size show. */
  settingFrame: boolean
  /** The Select drag marks out the Mirror's Area and cannot start in the Frame, and the Area's handles take a press
   * as the Selection's do. */
  marksArea: boolean
}

/** Worked out once, so the surface reads one value instead of a boolean per tool and mode. */
export function toolCapabilities(tool: Tool | undefined, modes: ToolModes = {}): ToolCapabilities {
  const picking = modes.picking === true
  return {
    tool,
    moves: tool === 'hand',
    selects: tool === 'select' || tool === 'piece',
    selectsAnywhere: tool === 'select',
    nearestOnPress: tool === 'fill',
    blocksMargin: !picking && (tool === 'paint' || tool === 'fill' || modes.pasteArmed === true),
    picking,
    markerHidden: modes.spaceHeld === true,
    settingFrame: modes.settingFrame === true,
    marksArea: tool === 'select' && modes.markingArea === true,
  }
}
