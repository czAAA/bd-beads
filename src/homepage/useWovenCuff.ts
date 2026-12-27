import { firstFrameId } from '../domain/layerRecord'
import { onScopeDispose, shallowRef, watch, type ShallowRef } from 'vue'
import { moveToRow, rowProgressPosition } from '../domain/rowProgress'
import type { Project } from '../domain/project'
import { useRowOps, type RowPress } from '../composables/project/useRowOps'
import type { Translations } from '../i18n/translations'
import { wovenCuff } from './inside/demoProjects'
import { useDialogs } from '../composables/shell/useDialogs'

/** Under reduced motion the cuff doesn't weave by itself. */
const STILL_PASSES = 6

/** The timing is the `--welcome-cuff-*` values. */
export interface WovenCuffDeps {
  timing: () => { stepMs: number; holdMs: number; passes: number }
  reducedMotion: () => boolean
  shown: () => boolean
  announce: (text: string) => void
  messages: () => Translations
}

/** Stepped by the editor's own Row progress, a pass every step while its section is shown, until a press takes over
 * for the visit. A Project of its own, never saved. */
export function useWovenCuff(deps: WovenCuffDeps): { project: ShallowRef<Project>; rowPress: ShallowRef<RowPress | undefined>; moveRow: (delta: number) => void } {
  const start = wovenCuff()
  const project = shallowRef(deps.reducedMotion() ? moveToRow(start, STILL_PASSES, firstFrameId(start)) : start)
  /** Only a press is said aloud: the weaving by itself is not news. */
  let pressing = false
  const rows = useRowOps({
    saysStart: false,
    currentProject: () => project.value,
    replaceProject: (next) => (project.value = next),
    showToast: () => undefined,
    messages: deps.messages,
    // Its rows are only stepped: the one question Row progress asks, Reset, is never asked here.
    dialogs: useDialogs(),
    announce: (text) => {
      if (pressing) deps.announce(text)
    },
  })

  /** The cuff no longer weaves by itself this visit. */
  let taken = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const done = () => rowProgressPosition(project.value, firstFrameId(project.value)).current

  function halt(): void {
    clearTimeout(timer)
    timer = undefined
  }

  /** Once the last pass is done, a rest and then back to the first. */
  function schedule(): void {
    halt()
    const { stepMs, holdMs, passes } = deps.timing()
    if (taken || deps.reducedMotion() || !deps.shown() || stepMs <= 0) return
    const resting = done() >= passes
    timer = setTimeout(() => {
      if (resting) rows.jumpToRow(0)
      else rows.onMoveRow(1)
      schedule()
    }, resting ? holdMs : stepMs)
  }

  watch(deps.shown, schedule, { immediate: true })
  onScopeDispose(halt)

  /** Row done (1) or Back a row (-1): as in the editor, never past the last of the cuff's passes. */
  function moveRow(delta: number): void {
    taken = true
    halt()
    if (delta > 0 && done() >= deps.timing().passes) return
    pressing = true
    rows.onMoveRow(delta)
    pressing = false
  }

  return { project, rowPress: rows.rowPress, moveRow }
}
