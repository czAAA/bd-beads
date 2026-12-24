import { inject, provide, shallowRef, watch, type InjectionKey, type Ref } from 'vue'
import { beadsInColors } from '../../domain/colorBeads'
import { sameLayers } from '../../domain/layerBeads'
import { projectPalette, type Palette, type PaletteCode, type PaletteColor } from '../../domain/palette'
import { samePalette } from '../../domain/paletteEdits'
import type { Project } from '../../domain/project'
import { replaceColor, type ReplaceScope } from '../../domain/replaceColor'
import type { SwatchLetters } from '../../domain/swatchLetters'
import { plural } from '../../i18n/plural'
import type { FlowDeps } from '../shell/flowDeps'
import type { Edit } from '../project/useEdit'

export interface ReplaceColorFlowDeps extends Pick<FlowDeps, 'currentProject' | 'messages' | 'locale' | 'showToast'> {
  holdExempt: Edit['holdExempt']
  settle: Edit['settle']
  onUndo: () => void
  readOnly: () => boolean
  selectedColorId: Readonly<Ref<string | undefined>>
  /** With no tool switch. */
  selectColor: (colorId: string) => void
}

/** What opened the menu, so it shows itself lit and closes the menu when pressed again. */
export type ReplaceOpener = 'edit-palette' | 'colors-used'

/** One visit to the Replace color menu. */
export interface Replacing {
  color: PaletteColor
  scope: ReplaceScope
  opener: ReplaceOpener
  /** The Project it opened on, which every press starts from again. */
  before: Project
  /** The beads that change. */
  count: number
  /** What the beads wear now: `color` until another is chosen. */
  worn: PaletteColor
  offered: Palette
  letters: SwatchLetters
}

export function useReplaceColorFlow(deps: ReplaceColorFlowDeps) {
  const replacing = shallowRef<Replacing>()
  /** The Project as this menu left it; any other means something else changed it. */
  let landed: Project | undefined
  let painting = false

  function open(hex: string, opener: ReplaceOpener, scope: ReplaceScope = 'project') {
    const now = replacing.value
    close()
    const project = deps.currentProject()
    if (!project || deps.readOnly() || (now?.color.hex === hex && now.opener === opener)) return
    const offered = projectPalette(project)
    const color = offered.byHex(hex)
    if (!color) return
    deps.settle()
    landed = project
    painting = deps.selectedColorId.value === color.id
    replacing.value = { color, scope, opener, before: project, count: beadsInColors(project, new Set([hex])), worn: color, offered, letters: project.paletteLetters ?? {} }
  }

  function choose(hex: string, code?: PaletteCode) {
    const now = replacing.value
    const project = deps.currentProject()
    if (!now || !project) return
    const made = replaceColor(project, now.before, now.color.hex, { hex, code }, now.scope)
    landed = made.project
    if (deps.holdExempt(() => made.project).kind !== 'applied') return
    landed = deps.currentProject()
    const worn = made.offered.byHex(made.hex) ?? now.color
    replacing.value = { ...now, worn, offered: made.offered, letters: made.letters }
    if (!painting) return
    if (worn.id !== now.color.id) partners.set(worn.id, now.color.id).set(now.color.id, worn.id)
    deps.selectColor(worn.id)
  }

  /** Every way out keeps the result, as one Undo step. */
  function close() {
    const now = replacing.value
    if (!now) return
    replacing.value = undefined
    deps.settle()
    if (now.count === 0 || now.worn.id === now.color.id) return
    const t = deps.messages()
    deps.showToast('color-replaced', plural(deps.locale(), now.count, t.replaceColor.replaced), 'info', { label: t.palette.undoButton, run: deps.onUndo })
  }

  // Another edit (Clear all beads in the open Project panel) has taken this one's Undo step already and its beads with
  // it, so the menu goes without a toast, whose Undo would take back the other edit.
  watch(deps.currentProject, (project) => {
    const [now, was] = [replacing.value, landed]
    if (!now || !was || project === was) return
    if (project?.id === was.id && sameLayers(project, was) && samePalette(project, was)) landed = project
    else replacing.value = undefined
  }, { flush: 'sync' })

  // The other tab has it: what was chosen stays, and the steps are this tab's no more.
  watch(deps.readOnly, (elsewhere) => {
    if (!elsewhere) return
    replacing.value = undefined
    deps.settle()
  })

  /** A painting color that was replaced, and what it became, each by the other: Undo and Redo take one of the two out
   * of the Palette and bring the other. */
  const partners = new Map<string, string>()
  watch(() => deps.currentProject()?.palette, (palette) => {
    const selected = deps.selectedColorId.value
    const partner = selected && partners.get(selected)
    if (!replacing.value && palette && partner && !palette.includes(selected) && palette.includes(partner)) deps.selectColor(partner)
  })

  /** Where the menu stands, in px from the screen's top, for a panel that ends above it. */
  const menuTop = shallowRef<number>()

  return { replacing, open, choose, close, menuTop }
}

export type ReplaceColorFlow = ReturnType<typeof useReplaceColorFlow>

const replaceColorKey: InjectionKey<ReplaceColorFlow> = Symbol('replaceColor')

export function provideReplaceColor(flow: ReplaceColorFlow) {
  provide(replaceColorKey, flow)
}

/** Absent (mounted alone) means no color offers Replace. */
export function useReplaceColor(): ReplaceColorFlow | undefined {
  return inject(replaceColorKey, undefined)
}
