import { computed, onScopeDispose, ref, watch } from 'vue'
import { labelStep, SAVE_THRESHOLD, saveThreshold, staleOnOpen, type SinceFile } from '../../domain/beadsSinceFile'
import type { PersistentStorage } from '../../services/persistentStorage'

export interface SaveReminderDeps {
  project: () => { id: string; createdAt: number } | undefined
  since: () => SinceFile
  persistentStorage: PersistentStorage
  /** A stroke is under way, or a panel, sheet, dialog or Adjust is open: the ring and its label wait. */
  busy: () => boolean
  /** Said once each time the label opens, in the polite live region. */
  announce: (beads: number) => void
  /** Nowhere for the ring to stand: a dot says it, which opens no label and is announced once, as it comes. */
  ringless?: () => boolean
  now?: () => number
}

/** No stroke, Fill or paste has landed for this long before the ring appears or its label opens. */
const IDLE_MS = 3000
/** `--save-ring-label-time`. */
const LABEL_MS = 4000
/** How long the ring stays on the canvas before it moves into the Project panel. */
const DOCK_MS = 90_000
/** How long after the pointer or focus leaves a held label closes. */
const LEAVE_MS = 1000

/** The threshold is higher where the browser keeps storage. The label opens for a moment as the ring appears, at
 * every further 100 beads and when a Project 7 days behind opens; never mid-stroke or over an open panel. */
export function useSaveReminder(deps: SaveReminderDeps) {
  const now = deps.now ?? Date.now
  const threshold = ref(SAVE_THRESHOLD)
  void deps.persistentStorage.persisted().then((persisted) => void (threshold.value = saveThreshold(persisted === true)))

  const shown = ref(false)
  const labelOpen = ref(false)
  /** Moved into the Project panel, with a dot on the strip's Project. */
  const docked = ref(false)
  let dockTimer: ReturnType<typeof setTimeout> | undefined
  /** Since the Project opened: Undo then Redo past a label step opens nothing again. */
  let reached = -1
  let lastLanded = -Infinity
  let pendingAppear = false
  let pendingLabel = false
  let held = false
  let idleTimer: ReturnType<typeof setTimeout> | undefined
  let closeTimer: ReturnType<typeof setTimeout> | undefined

  function closeLabel() {
    clearTimeout(closeTimer)
    labelOpen.value = false
  }

  function openLabel() {
    labelOpen.value = true
    deps.announce(deps.since().beads)
    clearTimeout(closeTimer)
    if (!held) closeTimer = setTimeout(closeLabel, LABEL_MS)
  }

  /** Once nothing has landed for a while and nothing is open; else waits. */
  function settle() {
    clearTimeout(idleTimer)
    if (!pendingAppear && !pendingLabel) return
    const wait = lastLanded + IDLE_MS - now()
    if (wait > 0) {
      idleTimer = setTimeout(settle, wait)
      return
    }
    if (deps.busy()) return
    if (pendingLabel && !deps.ringless?.()) openLabel()
    else if (pendingAppear) deps.announce(deps.since().beads)
    if (pendingAppear) shown.value = true
    pendingAppear = pendingLabel = false
  }

  function reset() {
    clearTimeout(idleTimer)
    clearTimeout(dockTimer)
    docked.value = false
    closeLabel()
    pendingAppear = pendingLabel = false
  }

  watch(
    () => [deps.project()?.id, threshold.value, deps.since().beads] as const,
    ([id, limit, beads], before) => {
      const step = labelStep(beads, limit)
      // A Project opening, or the threshold learnt: the ring shows at once, the label only for a Project long behind.
      if (!before || before[0] !== id || before[1] !== limit) {
        reset()
        const project = deps.project()
        shown.value = project !== undefined && step >= 0
        armDock()
        reached = step
        pendingLabel = project !== undefined && before?.[0] !== id && staleOnOpen(deps.since(), project.createdAt, limit, now())
        settle()
        return
      }
      lastLanded = now()
      if (step < 0) {
        reset()
        shown.value = false
        reached = -1
        return
      }
      if (!shown.value && !pendingAppear) pendingAppear = pendingLabel = true
      else if (step > reached) pendingLabel = true
      reached = Math.max(reached, step)
      settle()
    },
    { immediate: true },
  )

  /** `shown` alone can't say when to restart: it can already be true when the watcher is made or when a Project
   * opens, and `reset` clears the timer without it changing. */
  function armDock() {
    clearTimeout(dockTimer)
    if (shown.value && !docked.value) dockTimer = setTimeout(() => void (docked.value = true), DOCK_MS)
  }

  watch(shown, armDock)

  watch(deps.busy, (busy) => {
    if (!busy) settle()
  })

  /** While the pointer or focus is on the ring an open label stays open, and closes a moment after it leaves. */
  function hold(on: boolean) {
    held = on
    clearTimeout(closeTimer)
    if (!on && labelOpen.value) closeTimer = setTimeout(closeLabel, LEAVE_MS)
  }

  onScopeDispose(() => {
    clearTimeout(dockTimer)
    clearTimeout(idleTimer)
    clearTimeout(closeTimer)
  })

  const onCanvas = computed(() => shown.value && !docked.value)
  const inPanel = computed(() => shown.value && docked.value)

  return { shown, onCanvas, inPanel, labelOpen, docked, threshold, hold }
}
