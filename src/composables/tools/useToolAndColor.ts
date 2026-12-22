import { computed, ref, watch, type Ref } from 'vue'
import { normalizeHex } from '../../domain/color'
import { startColorId, type Palette } from '../../domain/palette'
import type { Tool } from '../../domain/tool'

export interface ToolAndColorDeps {
  leaveSelectTool: () => void
  palette: () => Palette
  /** With no Project open, `palette` is not one to choose the opening color from. */
  projectOpen: () => boolean
  /** Even the tool already active: choosing a tool ends Set Frame. */
  onToolChosen?: () => void
  /** `#rrggbb`: the color a refresh opens on, kept up to date as the color changes. */
  paintColor?: Ref<string | undefined>
}

export function useToolAndColor(deps: ToolAndColorDeps) {
  const selectedColorId = ref<string | undefined>(undefined)

  // Kept on its Toolbox slot for the session even after a swatch deselects it, never persisted. It is the paint color
  // exactly when selectedColorId is unset.
  const customColor = ref<string | undefined>(undefined)

  const activeTool = ref<Tool>('paint')

  /** The one last painted with, else the default swatch, so a Project never opens on a dead pick-a-color-first step. */
  function chooseOpeningColor() {
    const remembered = deps.paintColor?.value
    const swatch = remembered ? deps.palette().byHex(remembered) : undefined
    if (remembered && !swatch) customColor.value = remembered
    else selectedColorId.value = swatch?.id ?? deps.palette().defaultColorId
  }

  // At once when the editor opens on a Project, else as the first one opens (ticket 1273).
  if (deps.projectOpen()) chooseOpeningColor()
  else watch(deps.projectOpen, chooseOpeningColor, { once: true, flush: 'sync' })

  function selectedColorHex(): string | null {
    if (selectedColorId.value) {
      return deps.palette().byId(selectedColorId.value)?.hex ?? null
    }
    return customColor.value ?? null
  }

  /** Null draws a neutral outline. */
  const previewColor = computed(() => selectedColorHex())

  function onSelectTool(tool: Tool) {
    deps.onToolChosen?.()
    // A clipboard outliving its marquee would be invisible state: a click on return would stamp from nowhere. Select
    // and Piece share one Selection.
    if (tool !== 'select' && tool !== 'piece') {
      deps.leaveSelectTool()
    }

    activeTool.value = tool
  }

  // Fill already paints with the picked color, so it stays Fill.
  function switchToPaintOnColorPick() {
    if (activeTool.value !== 'paint' && activeTool.value !== 'fill') {
      onSelectTool('paint')
    }
  }

  /** The Custom slot keeps showing its last hex, just unselected. */
  function onSelectColor(colorId: string) {
    selectedColorId.value = colorId
    switchToPaintOnColorPick()
  }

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

  /** No tool switch, since the color was already painting. */
  function onCustomColorAdded(colorId: string) {
    selectedColorId.value = colorId
  }

  /** The swatch that shows on the new Project's Background's hex: gold on a dark one and red on a light one, on
   * whichever tool is in hand. A later Background keeps the color. */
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
