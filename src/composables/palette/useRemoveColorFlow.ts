import { computed, type Ref } from 'vue'
import { CUSTOM_COLORS, catalogName, type Palette } from '../../domain/palette'
import { fillBlanks } from '../../domain/fillBlanks'
import { plural, type PluralForms } from '../../i18n/plural'
import type { FlowDeps } from '../shell/flowDeps'

export interface RemoveColorFlowDeps extends Pick<FlowDeps, 'messages' | 'locale' | 'showToast' | 'dialogs'> {
  palette: Readonly<Ref<Palette>>
  /** Each hands back how to put what it removed back, or undefined when nothing was removed. */
  removeAdded: (colorId: string) => (() => void) | undefined
  removeSection: (section: string) => (() => void) | undefined
  paintedBeads: (colorIds: readonly string[]) => number
  selectedColorId: Readonly<Ref<string | undefined>>
  onSelectColor: (colorId: string) => void
}

/** The beads painted in a removed color leave with it. Undo selects the active color again, unless another was
 * chosen since. */
export function useRemoveColorFlow(deps: RemoveColorFlowDeps) {
  const dialogs = deps.dialogs
  /** `removesChosen` says whether the chosen color is among those `remove` takes out. */
  function removeWithUndo(removesChosen: (colorId: string) => boolean, remove: () => (() => void) | undefined, toastId: string, text: string) {
    const previous = deps.selectedColorId.value
    const wasSelected = !!previous && removesChosen(previous)
    const restore = remove()
    if (!restore) return
    const fallback = deps.palette.value.defaultColorId
    if (wasSelected && fallback) deps.onSelectColor(fallback)
    deps.showToast(toastId, text, 'info', {
      label: deps.messages().palette.undoButton,
      run: () => {
        restore()
        if (wasSelected && deps.selectedColorId.value === fallback) deps.onSelectColor(previous)
      },
    })
  }

  const pendingColorRemovalId = dialogs.question<string>('remove-color')
  const pendingColorRemovalHex = computed(() => deps.palette.value.byId(pendingColorRemovalId.value)?.hex)
  const removeColorMessage = computed(() => {
    const [colorId, hex] = [pendingColorRemovalId.value, pendingColorRemovalHex.value]
    if (!colorId || !hex) return ''
    const t = deps.messages().palette
    return withBeads(fillBlanks(t.removeConfirmMessage, { hex }), [colorId], t.removeConfirmBeads)
  })
  function withBeads(text: string, colorIds: readonly string[], beads: PluralForms): string {
    const count = deps.paintedBeads(colorIds)
    return count > 0 ? `${text} ${plural(deps.locale(), count, beads)}` : text
  }
  function onRequestRemoveAddedColor(colorId: string) {
    pendingColorRemovalId.value = colorId
  }
  function onCancelRemoveAddedColor() {
    pendingColorRemovalId.value = undefined
  }
  function onConfirmRemoveAddedColor() {
    const colorId = pendingColorRemovalId.value
    pendingColorRemovalId.value = undefined
    if (colorId) onRemoveAddedColor(colorId)
  }
  /** With no question: a press on a Bead colors row that is in the Palette runs it at once, as a second press there
   * puts the code back. */
  function onRemoveAddedColor(colorId: string) {
    // One toast per swatch, so removing a second doesn't take the first one's Undo away.
    removeWithUndo((chosen) => chosen === colorId, () => deps.removeAdded(colorId), `palette-removed-${colorId}`, deps.messages().palette.removed)
  }
  /** Asks first only when beads are painted in the color, as they would leave with it. */
  function onRemoveAddedColorOrAsk(colorId: string) {
    if (deps.paintedBeads([colorId]) > 0) onRequestRemoveAddedColor(colorId)
    else onRemoveAddedColor(colorId)
  }

  const pendingSectionRemoval = dialogs.question<string>('remove-section')
  const sectionColorIds = computed(() => deps.palette.value.sections.find((section) => section.id === pendingSectionRemoval.value)?.colors.map((color) => color.id) ?? [])
  const sectionName = (section: string) => (section === CUSTOM_COLORS ? deps.messages().palette.customColors : catalogName(section))
  const removeSectionTitle = computed(() => {
    const t = deps.messages().palette
    const section = pendingSectionRemoval.value
    return !section || section === CUSTOM_COLORS ? t.removeAllConfirmTitle : fillBlanks(t.removeSectionTitle, { section: sectionName(section) })
  })
  const removeSectionMessage = computed(() => {
    const t = deps.messages().palette
    return withBeads(plural(deps.locale(), sectionColorIds.value.length, t.removeAllConfirmMessage), sectionColorIds.value, t.removeAllConfirmBeads)
  })
  function onRequestRemoveSection(section: string) {
    pendingSectionRemoval.value = section
  }
  function onCancelRemoveSection() {
    pendingSectionRemoval.value = undefined
  }
  function onConfirmRemoveSection() {
    const section = pendingSectionRemoval.value
    const leaving = new Set(sectionColorIds.value)
    pendingSectionRemoval.value = undefined
    if (!section) return
    const t = deps.messages().palette
    const text = section === CUSTOM_COLORS ? t.removedAll : fillBlanks(t.removedSection, { section: sectionName(section) })
    removeWithUndo((chosen) => leaving.has(chosen), () => deps.removeSection(section), `palette-removed-${section}`, text)
  }

  return {
    pendingColorRemovalId,
    pendingColorRemovalHex,
    removeColorMessage,
    onRequestRemoveAddedColor,
    onCancelRemoveAddedColor,
    onConfirmRemoveAddedColor,
    onRemoveAddedColor,
    onRemoveAddedColorOrAsk,
    pendingSectionRemoval,
    removeSectionTitle,
    removeSectionMessage,
    onRequestRemoveSection,
    onCancelRemoveSection,
    onConfirmRemoveSection,
  }
}
