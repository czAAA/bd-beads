import { computed, inject, provide, ref, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import { addUsedColor, addUsedColors, createPalette, defaultPaletteIds, moveSection as moveSectionOf, moveSlot, projectPalette, removeColor, removeSection as removeSectionOf, restoreColor, CUSTOM_COLORS, type AddUsedColorOutcome, type Palette, type PaletteCode, type PaletteCodes, type PaletteIds } from '../../domain/palette'
import { setPalette as withPalette, setSwatchLetter, withLettersBack } from '../../domain/paletteEdits'
import { withLetter, type SwatchLetters } from '../../domain/swatchLetters'
import { beadsInColors, withBeadsBackIn, withoutBeadsIn } from '../../domain/colorBeads'
import type { Project } from '../../domain/project'
import type { EditFn } from '../project/useEdit'
import type { FlowDeps } from '../shell/flowDeps'

function hexesOf(project: Project, colorIds: readonly string[]): Set<string> {
  return new Set(projectPalette(project).colors.filter((color) => colorIds.includes(color.id)).map((color) => color.hex))
}

/** So putting a removed swatch back brings its code too. */
function codesOf(project: Project, colorIds: readonly string[]): PaletteCodes {
  const hexes = projectPalette(project).colors.filter((color) => colorIds.includes(color.id)).map((color) => color.hex)
  return Object.fromEntries(hexes.flatMap((hex) => (project.paletteCodes?.[hex] ? [[hex, project.paletteCodes[hex]!]] : [])))
}

/** So putting a removed swatch back brings its letter too. */
function lettersOf(project: Project, colorIds: readonly string[]): SwatchLetters {
  const hexes = projectPalette(project).colors.filter((color) => colorIds.includes(color.id)).map((color) => color.hex)
  return Object.fromEntries(hexes.flatMap((hex) => (project.paletteLetters?.[hex] ? [[hex, project.paletteLetters[hex]!]] : [])))
}

const paletteKey: InjectionKey<ComputedRef<Palette>> = Symbol('palette')

export interface ProjectPaletteDeps extends Pick<FlowDeps, 'currentProject'> {
  edit: EditFn
}

/** Every change is an Edit, so Undo covers it. Call once from the shell. */
export function useProjectPalette({ currentProject, edit }: ProjectPaletteDeps) {
  const palette = computed(() => {
    const project = currentProject()
    return project ? projectPalette(project) : createPalette(defaultPaletteIds())
  })
  provide(paletteKey, palette)

  /** `letters` are given back to the colors that had them: a removal's Undo. */
  function setPalette(ids: PaletteIds, codes?: PaletteCodes, letters?: SwatchLetters) {
    edit('exempt', (project) => (letters ? withLettersBack(withPalette(project, ids, codes), letters) : withPalette(project, ids, codes)))
  }

  /** The swatch the last color added was a shade apart from. Told once; the next add, or closing the popover, takes
   * it away. */
  const nudge = ref<ColorClash>()

  /** Hands back whether the color joined and the swatch it is. */
  function addUsed(hex: string, code?: PaletteCode): { outcome: AddUsedColorOutcome; colorId?: string } {
    const project = currentProject()
    if (!project) return { outcome: 'known' }
    const { ids, outcome, colorId, codes, nudgedFrom } = addUsedColor(project.palette, hex, project.paletteCodes, code)
    nudge.value = nudgedFrom ? { section: nudgedFrom.catalog ?? CUSTOM_COLORS, ...(nudgedFrom.code ? { code: nudgedFrom.code } : {}) } : undefined
    if (outcome === 'added') setPalette(ids, codes)
    return { outcome, colorId }
  }

  /** In one Edit; the paint color stays. */
  function addAll(hexes: readonly string[]) {
    const project = currentProject()
    if (!project) return
    nudge.value = undefined
    const ids = addUsedColors(project.palette, hexes, project.paletteCodes)
    if (ids.length > project.palette.length) setPalette(ids)
  }

  /** Every bead painted in it goes too. Hands back how to put it back, or undefined for a color the Palette doesn't
   * hold. */
  function removeAdded(colorId: string): (() => void) | undefined {
    const project = currentProject()
    const removal = project && removeColor(project.palette, colorId)
    if (!removal) return undefined
    return removeColors(project, removal.ids, [colorId], (now) => restoreColor(now.palette, colorId, removal.slot))
  }

  /** In one Edit, its beads with it. Hands back how to put it back, or undefined for a section the Palette doesn't
   * show. */
  function removeSection(section: string): (() => void) | undefined {
    const project = currentProject()
    return project && removeAll(project, removeSectionOf(project.palette, project.paletteCodes ?? {}, section))
  }

  function removeAll(project: Project, removal: { ids: PaletteIds; removed: { colorId: string; slot: number }[] }): (() => void) | undefined {
    if (removal.removed.length === 0) return undefined
    const colorIds = removal.removed.map(({ colorId }) => colorId)
    const restored = (now: Project) => removal.removed.reduce((ids, { colorId, slot }) => restoreColor(ids, colorId, slot), now.palette)
    return removeColors(project, removal.ids, colorIds, restored)
  }

  /** `ids` is the Palette left. Hands back the Undo: the Palette `restored` gives, the codes and letters, and the
   * beads where still empty. */
  function removeColors(project: Project, ids: PaletteIds, colorIds: readonly string[], restored: (now: Project) => PaletteIds): () => void {
    const hexes = hexesOf(project, colorIds)
    const codes = codesOf(project, colorIds)
    const letters = lettersOf(project, colorIds)
    edit('exempt', (now) => withoutBeadsIn(withPalette(now, ids), hexes))
    return () => edit('exempt', (now) => withBeadsBackIn(withLettersBack(withPalette(now, restored(now), codes), letters), project, hexes))
  }

  function paintedBeads(colorIds: readonly string[]): number {
    const project = currentProject()
    return project ? beadsInColors(project, hexesOf(project, colorIds)) : 0
  }

  /** A swatch's Shift+key follows the slot it lands in. */
  function moveColor(from: number, to: number) {
    setPalette(moveSlot(palette.value.colors.map((color) => color.id), from, to))
  }

  /** The slots, with their Shift+keys, count across sections in the new order. */
  function moveSection(section: string, by: number) {
    const project = currentProject()
    if (project) setPalette(moveSectionOf(project.palette, project.paletteCodes ?? {}, section, by))
  }

  /** Hands back the color that had the letter and the one it got instead, or nothing when no other color had it. */
  function setLetter(hex: string, letter: string): LetterSwap | undefined {
    const letters = currentProject()?.paletteLetters
    const changed = letters && withLetter(letters, hex, letter)
    if (!changed) return undefined
    edit('exempt', (project) => setSwatchLetter(project, hex, letter))
    return changed.swapped
  }

  return { palette, addUsed, addAll, nudge, clearNudge: () => (nudge.value = undefined), removeAdded, removeSection, paintedBeads, moveColor, moveSection, setLetter }
}

export interface ColorClash {
  section: string
  code?: string
}

export interface LetterSwap {
  hex: string
  letter: string
}

export interface PaletteLetters {
  letters: Readonly<Ref<SwatchLetters>>
  shown: Readonly<Ref<boolean>>
  setShown: (on: boolean) => void
  setLetter: (hex: string, letter: string) => LetterSwap | undefined
}

const lettersKey: InjectionKey<PaletteLetters | undefined> = Symbol('paletteLetters')

/** A host whose Palette is not the open Project's (the Convert image wizard's remap picker) hands out none, so its
 * swatches carry no letters. */
export function providePaletteLetters(letters: PaletteLetters | undefined) {
  provide(lettersKey, letters)
}

/** Absent (mounted alone, or the Convert image wizard's Palette) means no letters are shown or changed. */
export function usePaletteLetters(): PaletteLetters | undefined {
  return inject(lettersKey, undefined)
}

const removeKey: InjectionKey<(colorId: string) => void> = Symbol('removeAddedColor')

export function provideRemoveAddedColor(remove: (colorId: string) => void) {
  provide(removeKey, remove)
}

/** Absent (mounted alone) means no swatch offers removal. */
export function useRemoveAddedColor(): ((colorId: string) => void) | undefined {
  return inject(removeKey, undefined)
}

/** A Palette that is not the open Project's: the Convert image wizard's remap picker shows the Palette the new
 * Project will get. */
export function providePalette(palette: ComputedRef<Palette>) {
  provide(paletteKey, palette)
}

/** A new Project's when no app shell provides one (mounted alone). */
export function usePalette(): ComputedRef<Palette> {
  return inject(paletteKey, () => computed(() => createPalette(defaultPaletteIds())), true)
}

const recentsKey: InjectionKey<Readonly<Ref<readonly string[]>>> = Symbol('recentColors')

/** The Palette keeps the Tool pill's recent colors in their slots and rings them. */
export function provideRecentColors(recents: Readonly<Ref<readonly string[]>>) {
  provide(recentsKey, recents)
}

/** None when mounted alone. */
export function useRecentColors(): Readonly<Ref<readonly string[]>> {
  return inject(recentsKey, () => ref<readonly string[]>([]), true)
}

const nudgeKey: InjectionKey<{ nudge: Readonly<Ref<ColorClash | undefined>>; clear: () => void }> = Symbol('colorNudge')

export function provideColorNudge(nudge: Readonly<Ref<ColorClash | undefined>>, clear: () => void) {
  provide(nudgeKey, { nudge, clear })
}

/** Absent (mounted alone) means no note is told. */
export function useColorNudge() {
  return inject(nudgeKey, () => ({ nudge: ref<ColorClash>(), clear: () => {} }), true)
}

const addAllKey: InjectionKey<(hexes: readonly string[]) => void> = Symbol('addAllColors')

export function provideAddAllColors(addAll: (hexes: readonly string[]) => void) {
  provide(addAllKey, addAll)
}

/** Absent (mounted alone) means no Add all is offered. */
export function useAddAllColors(): ((hexes: readonly string[]) => void) | undefined {
  return inject(addAllKey, undefined)
}

const moveKey: InjectionKey<(from: number, to: number) => void> = Symbol('moveColor')

export function provideMoveColor(move: (from: number, to: number) => void) {
  provide(moveKey, move)
}

/** Absent (mounted alone) means the Palette can't be rearranged. */
export function useMoveColor(): ((from: number, to: number) => void) | undefined {
  return inject(moveKey, undefined)
}

const moveSectionKey: InjectionKey<(section: string, by: number) => void> = Symbol('moveSection')

export function provideMoveSection(move: (section: string, by: number) => void) {
  provide(moveSectionKey, move)
}

/** Absent (mounted alone) means the sections can't be rearranged. */
export function useMoveSection(): ((section: string, by: number) => void) | undefined {
  return inject(moveSectionKey, undefined)
}

const removeSectionKey: InjectionKey<(section: string) => void> = Symbol('removeSection')

export function provideRemoveSection(remove: (section: string) => void) {
  provide(removeSectionKey, remove)
}

/** Absent (mounted alone) means no section offers removal. */
export function useRemoveSection(): ((section: string) => void) | undefined {
  return inject(removeSectionKey, undefined)
}

export interface ColorPick {
  picking: Readonly<Ref<boolean>>
  toggle: () => void
}

const colorPickKey: InjectionKey<ColorPick> = Symbol('colorPick')

export function provideColorPick(pick: ColorPick) {
  provide(colorPickKey, pick)
}

/** Absent (mounted alone) means there is no canvas to pick from, so no button is offered. */
export function useColorPick(): ColorPick | undefined {
  return inject(colorPickKey, undefined)
}
