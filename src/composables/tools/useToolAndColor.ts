import { computed, ref, watch, type Ref } from 'vue'
import { normalizeHex } from '../../domain/color'
import { startColorId, type Palette } from '../../domain/palette'
import type { Tool } from '../../domain/tool'

/** What choosing a tool needs from the app shell: leaving Select forgets what it was holding. */
export interface ToolAndColorDeps {
  leaveSelectTool: () => void
  /** The Palette as it stands, built-in and added swatches. */
  palette: () => Palette
  /** Whether a Project is open: with none, `palette` is not one to choose the opening color from (ticket 1273). */
  projectOpen: () => boolean
  /** Called whenever a tool is chosen, even the one already active: choosing a tool ends Set Frame. */
  onToolChosen?: () => void
  /** The device's last paint color (`#rrggbb`): the color a refresh opens on, kept up to date as the color changes. */
  paintColor?: Ref<string | undefined>
}

// The active tool and the paint color (tickets 58, 171, 206; ADR 0020): which of the four tools is active, and which of
// the two mutually exclusive paint colors (a Palette swatch or the Custom color) is chosen. Deps are
// read lazily.
export function useToolAndColor(deps: ToolAndColorDeps) {
  const selectedColorId = ref<string | undefined>(undefined)

  // The last Custom color chosen (CONTEXT.md): a one-off hex outside the Palette, kept on its Toolbox slot for the
  // session even after a swatch deselects it, replaced only by a new Custom color, never persisted. It is the paint
  // color exactly when selectedColorId is unset; onSelectColor/onSelectCustomColor keep the two exclusive.
  const customColor = ref<string | undefined>(undefined)

  const activeTool = ref<Tool>('paint')

  /** The color the first open Project starts painting with: the one last painted with (its Palette swatch if the Palette
   * has it, else as the Custom color), else the default swatch, so it never opens on a dead pick-a-color-first step. */
  function chooseOpeningColor() {
    if (selectedColorId.value || customColor.value) return
    const remembered = deps.paintColor?.value
    const swatch = remembered ? deps.palette().byHex(remembered) : undefined
    if (remembered && !swatch) customColor.value = remembered
    else selectedColorId.value = swatch?.id ?? deps.palette().defaultColorId
  }

  // At once when the editor opens on a Project, else as the first one opens (ticket 1273).
  if (deps.projectOpen()) chooseOpeningColor()
  else {
    const stop = watch(deps.projectOpen, (open) => {
      if (!open) return
      stop()
      chooseOpeningColor()
    }, { flush: 'sync' })
  }

  /** The current paint color's hex: the selected Palette color or the Custom color — whichever is
   * active; null when none is. */
  function selectedColorHex(): string | null {
    if (selectedColorId.value) {
      return deps.palette().byId(selectedColorId.value)?.hex ?? null
    }
    return customColor.value ?? null
  }

  /** The color the hover preview shows; null (a neutral outline, not a color) when nothing is selected. */
  const previewColor = computed(() => selectedColorHex())

  function onSelectTool(tool: Tool) {
    deps.onToolChosen?.()
    // Leaving Select forgets what it held: a clipboard outliving its marquee would be invisible state (a click on
    // return would stamp from nowhere). Re-choosing Select while active leaves both alone; Select and Piece share one
    // Selection (ticket 414).
    if (tool !== 'select' && tool !== 'piece') {
      deps.leaveSelectTool()
    }

    activeTool.value = tool
  }

  // Picking a color while a tool that paints nothing is active switches to Paint (ticket 171). Fill already paints with
  // the picked color, so it stays Fill.
  function switchToPaintOnColorPick() {
    if (activeTool.value !== 'paint' && activeTool.value !== 'fill') {
      onSelectTool('paint')
    }
  }

  /** Choosing a Palette swatch deselects Custom color (CONTEXT.md); the Custom slot keeps
   * showing its last hex, just unselected. */
  function onSelectColor(colorId: string) {
    selectedColorId.value = colorId
    switchToPaintOnColorPick()
  }

  /** Choosing a Custom color makes it the paint color and deselects the active Palette swatch, and
   * vice versa. */
  function onSelectCustomColor(hex: string) {
    customColor.value = hex
    // A hex the Palette already has (built-in, or added earlier) just selects that swatch (ticket 227).
    const match = deps.palette().byHex(normalizeHex(hex) ?? hex)
    if (match) {
      onSelectColor(match.id)
      return
    }
    selectedColorId.value = undefined
    switchToPaintOnColorPick()
  }

  /** The Custom color just joined the Palette (ticket 227): its new swatch is now the selected one, with no tool
   * switch since it was already painting. */
  function onCustomColorAdded(colorId: string) {
    selectedColorId.value = colorId
  }

  /** A new Project was made (ticket 0838): it starts painting with the swatch that shows on its Background's hex, gold
   * on a dark one and red on a light one, on whichever tool is in hand. Only then: a later Background keeps the color. */
  function onStartOn(background: string) {
    selectedColorId.value = startColorId(deps.palette(), background)
  }

  if (deps.paintColor) {
    const paintColor = deps.paintColor
    watch(selectedColorHex, (hex) => {
      if (hex) paintColor.value = hex
    })
  }

  return {
    activeTool,
    selectedColorId,
    customColor,
    selectedColorHex,
    previewColor,
    onSelectTool,
    onSelectColor,
    onSelectCustomColor,
    onCustomColorAdded,
    onStartOn,
  }
}
