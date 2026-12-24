import { computed, ref, watch } from 'vue'
import type { GridPosition } from '../../domain/grid'
import { beadColorAt } from '../../domain/layerBeads'
import type { Layer } from '../../domain/layers'
import { RADIAL_ROOM, radialCenterOnScreen, type RadialScreen } from '../../domain/radialToolbox'
import type { Tool } from '../../domain/tool'
import { cssZoomOf } from '../ui/cssZoom'
import { scopeRoom, type ShellScope } from '../ui/shellScope'
import type { FlowDeps } from '../shell/flowDeps'

export interface RadialToolboxDeps extends Pick<FlowDeps, 'currentProject'> {
  /** Open in another tab: the ring does not open then. */
  readOnly: () => boolean
  canUndo: () => boolean
  canRedo: () => boolean
  /** What the ring's three colour places hold, in the Tool pill's order. */
  recents: () => readonly string[]
  onSelectTool: (tool: Tool) => void
  pickRecent: (hex: string) => void
  onUndo: () => void
  onRedo: () => void
  toggleColorPick: () => void
  takeColorAt: (row: number, column: number, layer?: Layer) => void
  replaceColor: (hex: string) => void
  onOpenShelf: () => void
  /** The screen the ring stays on, in client px, with how many of them make one of the design system's px. Absent (a
   * test's flow), the ring opens on the pressed point. */
  screen?: () => ScaledScreen
}

type ScaledScreen = RadialScreen & { scale: number }

/** The window, or the box a shell lives in. The design system's px is 1/16 rem, which a larger text size draws
 * larger, and the Homepage's zoom again. */
export function radialScreenOf(scope: ShellScope): ScaledScreen {
  const room = scopeRoom(scope)
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
  return { left: room.left, top: room.top, width: room.right - room.left, height: room.bottom - room.top, scale: (rem > 0 ? rem / 16 : 1) * cssZoomOf(scope.root()) }
}

/** Each pick goes to the handler the item's existing control calls (ADR 0098), so nothing behaves differently in the
 * ring. A tool or a colour closes it; Undo and Redo keep it open. */
export function useRadialToolboxFlow(deps: RadialToolboxDeps) {
  const open = ref(false)
  /** In client px; kept after the ring closes, so it leaves where it stood. */
  const center = ref({ x: 0, y: 0 })
  /** None between positions or off the grid. */
  const position = ref<GridPosition>()

  /** Outlined on the Canvas: it says where the ring was opened once the ring has moved off it. */
  const pressed = computed(() => (open.value ? position.value : undefined))

  /** Of the bead the ring was opened on, for as long as it is there: an Undo in the ring may take it away. */
  const pressedColor = computed(() => {
    const project = deps.currentProject()
    const at = position.value
    return (project && at && beadColorAt(project, at.row, at.column, at.layer)) || undefined
  })

  /** Centred on the point (client px), or as near it as keeps the whole ring on the screen. On the Homepage's demo
   * only the tour's ghost reaches it: the demo's box is inert. */
  function openAt(at: { x: number; y: number }, pressed?: GridPosition) {
    if (deps.readOnly() || !deps.currentProject()) return
    const screen = deps.screen?.()
    center.value = screen ? radialCenterOnScreen(at, screen, { side: RADIAL_ROOM.side * screen.scale, top: RADIAL_ROOM.top * screen.scale }) : { x: at.x, y: at.y }
    position.value = pressed
    open.value = true
  }

  function close() {
    open.value = false
  }

  /** The surface times a hold only while the ring could open. */
  const canOpen = computed(() => !deps.readOnly() && !!deps.currentProject())
  /** In client px: the hairline is drawn round it. None when no hold is being timed. */
  const holdAt = ref<{ x: number; y: number }>()
  /** How many holds a pinch has ended: the surface, which never hears the second finger, stops timing its own. */
  const holdEnds = ref(0)

  /** With no point the hold has stopped: moved, lifted, or the ring is opening. */
  function hold(at?: { x: number; y: number }) {
    holdAt.value = at && canOpen.value ? { x: at.x, y: at.y } : undefined
  }

  function endHold() {
    holdAt.value = undefined
    holdEnds.value += 1
  }

  // A Canvas that turns read-only under the open ring, or a Project that closes, takes the ring with it.
  watch(() => deps.readOnly() || !deps.currentProject(), (gone) => {
    if (gone) close()
  })

  function selectTool(tool: Tool) {
    deps.onSelectTool(tool)
    close()
  }

  function pickRecent(hex: string) {
    deps.pickRecent(hex)
    close()
  }

  /** Off a bead, picked while the pick is armed, it ends it. */
  function pickColor() {
    const at = position.value
    if (at && pressedColor.value) deps.takeColorAt(at.row, at.column, at.layer)
    else deps.toggleColorPick()
    close()
  }

  function replaceColor() {
    if (!pressedColor.value) return
    deps.replaceColor(pressedColor.value)
    close()
  }

  function openShelf() {
    deps.onOpenShelf()
    close()
  }

  function undo() {
    if (deps.canUndo()) deps.onUndo()
  }

  function redo() {
    if (deps.canRedo()) deps.onRedo()
  }

  return { open, center, openAt, close, selectTool, pickRecent, pickColor, replaceColor, openShelf, undo, redo, pressed, pressedColor, canOpen, holdAt, holdEnds, hold, endHold }
}
