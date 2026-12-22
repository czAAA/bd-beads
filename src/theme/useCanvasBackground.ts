import { computed, readonly, type ComputedRef, type Ref } from 'vue'
import { backgroundOf, firstFrameId, frameById, type Layered } from '../domain/layerRecord'
import type { Layer } from '../domain/grid'
import type { Background } from '../domain/project'
import {
  backgroundOfPick,
  canvasBackgroundOf,
  canvasTheme,
  marginColorOf,
  pickOf,
  shownChoice,
  type CanvasBackground,
  type CanvasChoice,
  type MarginChoice,
} from '../rendering/canvasBackgrounds'
import type { ProjectTheme } from '../rendering/beadLook'
import { useDevicePreferences, type DevicePreferences } from '../services/devicePreferences'
import { useResolvedTheme } from './useResolvedTheme'

export interface MarginColor {
  /** `auto`, 1 to 3, or `custom`. */
  choice: Readonly<Ref<MarginChoice>>
  customColor: Readonly<Ref<string | undefined>>
  /** The Canvas's background one step off. */
  auto: ComputedRef<string>
  setChoice: (next: MarginChoice) => void
  /** Also remembers it. */
  setCustomColor: (hex: string) => void
  titleBlock: Readonly<Ref<boolean>>
  setTitleBlock: (shown: boolean) => void
}

export interface ShownBackground {
  /** Its own, or the device's last pick where it has none. */
  background: Background
  /** A position in the theme's list, or `custom`. */
  choice: CanvasChoice
  /** Undefined in high contrast. */
  color: CanvasBackground | undefined
}

/** Each layer has its own Background; the device's last pick is what a new Project starts with and a layer saved
 * without one shows (ADR 0079). */
export function useCanvasBackground(
  project: () => Layered | undefined = () => undefined,
  preferences: DevicePreferences = useDevicePreferences(),
): {
  /** What a new Project starts on. */
  start: ComputedRef<Background>
  /** Kept while a numbered one shows. */
  customColor: Readonly<Ref<string | undefined>>
  /** The Frame of a Project without one reads the Canvas's. */
  shownOf: (layer: Layer) => ShownBackground
  /** Undefined in high contrast. */
  background: ComputedRef<CanvasBackground | undefined>
  projectTheme: ComputedRef<ProjectTheme>
  /** The Canvas's without a Frame. */
  frameTheme: ComputedRef<ProjectTheme>
  /** One object per look, so a draw keeps what it keeps per theme. */
  frameThemeOf: (layer: Layer) => ProjectTheme
  margin: MarginColor
  /** A Custom color becomes the last Custom color too. */
  remember: (background: Background) => void
} {
  const choice = preferences.get('canvasBackground')
  const customColor = preferences.get('canvasCustomColor')
  const marginChoice = preferences.get('marginColor')
  const marginCustomColor = preferences.get('marginCustomColor')
  const titleBlock = preferences.get('marginTitleBlock')
  const theme = useResolvedTheme()
  const start = computed(() => backgroundOfPick({ choice: choice.value, customColor: customColor.value }))
  const marginPick = () => ({ choice: marginChoice.value, customColor: marginCustomColor.value })
  const backgroundOfLayer = (layer: Layer): Background => {
    const open = project()
    const own = open && backgroundOf(open, layer !== 'canvas' && !frameById(open, layer) ? 'canvas' : layer)
    return own ?? start.value
  }
  const shownOf = (layer: Layer): ShownBackground => {
    const background = backgroundOfLayer(layer)
    const pick = pickOf(background)
    return { background, choice: shownChoice(theme.value, pick.choice, pick.customColor), color: canvasBackgroundOf(theme.value, pick.choice, pick.customColor) }
  }
  // A number or a string, so a Project replaced by an edit that leaves it alone changes no look below, and the surface
  // still draws only the rows the edit changed.
  const canvasBackground = computed(() => backgroundOfLayer('canvas'))
  const frameBackground = computed(() => backgroundOfLayer(firstFrameId(project())))
  const canvasPick = computed(() => pickOf(canvasBackground.value))
  const frameLooks = new Map<string, ProjectTheme>()
  return {
    start,
    customColor: readonly(customColor),
    shownOf,
    background: computed(() => canvasBackgroundOf(theme.value, canvasPick.value.choice, canvasPick.value.customColor)),
    projectTheme: computed(() => canvasTheme(theme.value, canvasPick.value.choice, canvasPick.value.customColor, marginPick())),
    frameTheme: computed(() => {
      const { choice: frameChoice, customColor: frameColor } = pickOf(frameBackground.value)
      return canvasTheme(theme.value, frameChoice, frameColor)
    }),
    frameThemeOf(layer) {
      const { choice: frameChoice, customColor: frameColor } = pickOf(backgroundOfLayer(layer))
      const key = JSON.stringify([theme.value, frameChoice, frameColor])
      let look = frameLooks.get(key)
      if (!look) frameLooks.set(key, (look = canvasTheme(theme.value, frameChoice, frameColor)))
      return look
    },
    margin: {
      choice: readonly(marginChoice),
      customColor: readonly(marginCustomColor),
      auto: computed(() => marginColorOf(theme.value, canvasPick.value.choice, canvasPick.value.customColor)),
      setChoice(next) {
        marginChoice.value = next
      },
      setCustomColor(hex) {
        marginCustomColor.value = hex
        marginChoice.value = 'custom'
      },
      titleBlock: readonly(titleBlock),
      setTitleBlock(shown) {
        titleBlock.value = shown
      },
    },
    remember(background) {
      const pick = pickOf(background)
      if (pick.customColor) customColor.value = pick.customColor
      choice.value = pick.choice
    },
  }
}
