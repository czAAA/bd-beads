import { computed, inject, provide, shallowRef, watch, type InjectionKey, type Ref } from 'vue'
import type { FrameId } from '../../domain/grid'
import { sameLayers } from '../../domain/layerBeads'
import { projectPalette, type Palette, type PaletteCode, type PaletteColor } from '../../domain/palette'
import { samePalette } from '../../domain/paletteEdits'
import type { Project } from '../../domain/project'
import type { ColorCount } from '../../domain/colorBeads'
import { beadsOfColors, colorsInScope, replacementShown, replaceColors, type NewColor, type ReplaceLook, type ReplaceScope } from '../../domain/replaceColor'
import type { BeadMap } from '../../domain/canvas'
import type { Selection } from '../../domain/selection'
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
export type ReplaceOpener = 'edit-palette' | 'colors-used' | 'beads-needed' | 'selection' | 'radial-toolbox'

/** One visit to the Replace color menu. */
export interface Replacing {
  scope: ReplaceScope
  opener: ReplaceOpener
  /** The Project it opened on, which every press starts from again. */
  before: Project
  /** The colors it can replace, each with its beads: a Selection's, most used first, else the one it opened on. */
  colors: { color: PaletteColor; count: number }[]
  /** The one a press replaces; none while it replaces them all. */
  color?: PaletteColor
  /** The beads a press changes. */
  count: number
  /** Those beads, by layer id. */
  beads: ReadonlyMap<string, BeadMap>
  /** A press has given them another color: they are shown as they are, to judge it. */
  pressed: boolean
  /** What those beads wear now: `color` until another is chosen, none where they differ. */
  worn?: PaletteColor
  offered: Palette
  letters: SwatchLetters
  /** By hex, what each color was last given: each keeps its own until the menu closes. */
  given: ReadonlyMap<string, NewColor>
}

export function useReplaceColorFlow(deps: ReplaceColorFlowDeps) {
  const replacing = shallowRef<Replacing>()
  /** The Project as this menu left it; any other means something else changed it. */
  let landed: Project | undefined
  let painting = false

  function open(hex: string, opener: ReplaceOpener, scope: ReplaceScope = 'project') {
    const now = replacing.value
    close()
    if (now?.color?.hex === hex && now.opener === opener) return
    start(opener, scope, (project) => [{ hex, count: colorsInScope(project, scope).find((used) => used.hex === hex)?.count ?? 0 }])
  }

  /** Its colors stand on top, all of them chosen; one color alone needs no choice. */
  function openSelection(selection: Selection) {
    const wasOpen = replacing.value?.opener === 'selection'
    close()
    const scope = { selection }
    if (!wasOpen) start('selection', scope, (project) => colorsInScope(project, scope))
  }

  function start(opener: ReplaceOpener, scope: ReplaceScope, colorsOf: (project: Project) => ColorCount[]) {
    const project = deps.currentProject()
    if (!project || deps.readOnly()) return
    const offered = projectPalette(project)
    const colors = colorsOf(project).flatMap(({ hex, count }) => {
      const color = offered.byHex(hex)
      return color ? [{ color, count }] : []
    })
    if (colors.length === 0) return
    deps.settle()
    landed = project
    // Only a color that leaves the Palette takes the painting color with it.
    painting = scope === 'project' && deps.selectedColorId.value === colors[0]!.color.id
    replacing.value = narrowed({ scope, opener, before: project, colors, count: 0, beads: new Map(), pressed: false, offered, letters: project.paletteLetters ?? {}, given: new Map() }, colors.length === 1 ? colors[0]!.color : undefined)
  }

  /** Has a press replace one of the Selection's colors, or all of them again. */
  function narrow(hex?: string) {
    const now = replacing.value
    const color = now?.colors.find((each) => each.color.hex === hex)?.color
    if (now && color !== now.color) replacing.value = narrowed(now, color)
  }

  /** What a press of this color gives, once the visit holds it. */
  function givenWith(now: Replacing, hex: string, code?: PaletteCode): Map<string, NewColor> {
    // A color this visit brought isn't in the Palette it starts from again, so its code comes along.
    const offered = now.offered.byHex(hex)
    const to = { hex, code: code ?? (offered?.code && offered.catalog ? { catalog: offered.catalog, code: offered.code } : undefined) }
    return new Map([...now.given, ...chosenOf(now).map(({ color }) => [color.hex, to] as const)])
  }

  /** The color pointed at, not yet chosen. */
  const previewed = shallowRef<{ hex: string; code?: PaletteCode }>()
  function preview(hex?: string, code?: PaletteCode) {
    previewed.value = replacing.value && hex ? { hex, code } : undefined
  }

  /** The row pointed at in a list of colors, while the menu is closed. */
  const traced = shallowRef<{ hex: string; scope: ReplaceScope }>()
  function trace(hex?: string, scope: ReplaceScope = 'project') {
    traced.value = !replacing.value && hex ? { hex, scope } : undefined
  }

  // A press, another choice or the menu's end takes both away.
  watch(replacing, () => (previewed.value = traced.value = undefined), { flush: 'sync' })

  const previewShown = computed(() => {
    const [now, to] = [replacing.value, previewed.value]
    return now && to && replacementShown(now.before, givenWith(now, to.hex, to.code), chosenOf(now)[0]!.color.hex)
  })
  const tracedBeads = computed(() => {
    const [project, row] = [deps.currentProject(), traced.value]
    return project && row && beadsOfColors(project, new Set([row.hex]), row.scope)
  })
  /** How the beads are drawn meanwhile, in the editor alone; none while they are drawn as they are. */
  const look = computed<ReplaceLook | undefined>(() => {
    const now = replacing.value
    if (!now) return tracedBeads.value && { beads: tracedBeads.value, dims: false }
    return now.pressed && !previewShown.value ? undefined : { beads: now.beads, shown: previewShown.value, dims: true }
  })

  function choose(hex: string, code?: PaletteCode) {
    const now = replacing.value
    const project = deps.currentProject()
    if (!now || !project) return
    const given = givenWith(now, hex, code)
    const made = replaceColors(project, now.before, given, now.scope)
    landed = made.project
    if (deps.holdExempt(() => made.project).kind !== 'applied') return
    landed = deps.currentProject()
    const next = pressedOn({ ...now, given: new Map([...given].map(([from, each]) => [from, { ...each, hex: made.worn.get(from) ?? from }])), offered: made.offered, letters: made.letters })
    replacing.value = next
    if (!painting || !next.worn || !now.color) return
    if (next.worn.id !== now.color.id) partners.set(next.worn.id, now.color.id).set(now.color.id, next.worn.id)
    deps.selectColor(next.worn.id)
  }

  /** Every way out keeps the result, as one Undo step. */
  function close() {
    const now = replacing.value
    if (!now) return
    replacing.value = undefined
    deps.settle()
    const count = beadsOf(now.colors.filter(({ color }) => wornHex(now, color) !== color.hex))
    if (count === 0) return
    const t = deps.messages()
    deps.showToast('color-replaced', plural(deps.locale(), count, t.replaceColor.replaced), 'info', { label: t.palette.undoButton, run: deps.onUndo })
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

  return { replacing, open, openSelection, narrow, choose, close, menuTop, preview, trace, look }
}

/** The visit a list of colors opened, which its rows show until it closes: Colors used, or one Frame's Beads needed. */
export function replacingFrom(flow: ReplaceColorFlow | undefined, scope: 'project' | { frame: FrameId }): Replacing | undefined {
  const now = flow?.replacing.value
  if (scope === 'project') return now?.opener === 'colors-used' ? now : undefined
  return now?.opener === 'beads-needed' && typeof now.scope === 'object' && 'frame' in now.scope && now.scope.frame === scope.frame ? now : undefined
}

const beadsOf = (colors: Replacing['colors']) => colors.reduce((sum, { count }) => sum + count, 0)
const wornHex = ({ given }: Pick<Replacing, 'given'>, color: PaletteColor) => given.get(color.hex)?.hex ?? color.hex

/** The colors a press replaces. */
const chosenOf = ({ color, colors }: Pick<Replacing, 'color' | 'colors'>) => (color ? colors.filter((each) => each.color.id === color.id) : colors)

function narrowed(now: Replacing, color: PaletteColor | undefined): Replacing {
  const chosen = chosenOf({ ...now, color })
  const beads = beadsOfColors(now.before, new Set(chosen.map((each) => each.color.hex)), now.scope)
  return { ...now, color, count: beadsOf(chosen), beads, pressed: false, worn: wornBy(now, chosen) }
}

/** Pressing the old color again is as before a press. */
function pressedOn(now: Replacing): Replacing {
  const chosen = chosenOf(now)
  return { ...now, pressed: chosen.some(({ color }) => wornHex(now, color) !== color.hex), worn: wornBy(now, chosen) }
}

function wornBy(now: Replacing, chosen: Replacing['colors']): PaletteColor | undefined {
  const worn = new Set(chosen.map((each) => wornHex(now, each.color)))
  return worn.size === 1 ? now.offered.byHex([...worn][0]!) : undefined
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
