import { hasInjectionContext, inject, provide, ref, type InjectionKey } from 'vue'
import type { BeadMap } from '../../domain/canvas'
import { piecesInSteps, type Piece } from '../../domain/pieces'
import { touchKey, type Weave } from '../../domain/weave'

// Pieces of a layer too big to walk on open or in a press, walked a step at a time in idle moments. Each shell has its
// own walks, so the Homepage's demo and an editor never take each other's askers.

/** The most one idle moment walks for, whatever the browser offers, so a press right after never waits on a walk. */
const SLICE_MS = 8
const FALLBACK_DELAY_MS = 50
/** How long the asking must have stopped before a walk starts: edits in a row walk nothing until the person pauses. */
const QUIET_MS = 1000

interface Walk {
  beads: BeadMap
  touch: number
  steps: Generator<undefined, Piece[]>
}

function whenIdle(work: (timeLeft: () => number) => void): void {
  const sliced = (offered: () => number) => {
    const until = performance.now() + SLICE_MS
    work(() => Math.min(offered(), until - performance.now()))
  }
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback((deadline) => sliced(() => deadline.timeRemaining()))
  } else {
    setTimeout(() => sliced(() => Infinity), FALLBACK_DELAY_MS)
  }
}

function createIdlePieces() {
  const finished = ref(0)

  /** What each set of beads walked to, with the touch key it was walked for. */
  const walked = new WeakMap<BeadMap, { touch: number; result: Piece[] }>()
  /** A later ask of the same asker replaces its walk: an edit made new beads. */
  const waiting = new Map<string, Walk>()
  let scheduled = false
  let quietUntil = 0

  function runSome(timeLeft: () => number): void {
    scheduled = false
    const wait = quietUntil - performance.now()
    if (wait > 0) {
      scheduled = true
      setTimeout(() => whenIdle(runSome), wait)
      return
    }
    // At least one step a moment, so a browser that reports no time left still gets through.
    let stepped = false
    for (const [asker, walk] of waiting) {
      while (!stepped || timeLeft() > 1) {
        stepped = true
        const step = walk.steps.next()
        if (!step.done) continue
        walked.set(walk.beads, { touch: walk.touch, result: step.value })
        waiting.delete(asker)
        finished.value += 1
        break
      }
      if (timeLeft() <= 1) break
    }
    schedule()
  }

  function schedule(): void {
    if (scheduled || waiting.size === 0) return
    scheduled = true
    whenIdle(runSome)
  }

  function piecesWhenIdle(asker: string, beads: BeadMap, weave: Weave): Piece[] | undefined {
    void finished.value
    const touch = touchKey(weave)
    const known = walked.get(beads)
    if (known && known.touch === touch) return known.result
    const current = waiting.get(asker)
    if (!current || current.beads !== beads || current.touch !== touch) {
      waiting.set(asker, { beads, touch, steps: piecesInSteps(beads, weave) })
      quietUntil = performance.now() + QUIET_MS
      schedule()
    }
    return undefined
  }

  return piecesWhenIdle
}

type PiecesWhenIdle = ReturnType<typeof createIdlePieces>

const idlePiecesKey: InjectionKey<PiecesWhenIdle> = Symbol('idlePieces')
/** Outside any shell: the Homepage's own Saved Projects list, a component mounted on its own in a test. */
const pageWalks = createIdlePieces()

export function provideIdlePieces(): void {
  provide(idlePiecesKey, createIdlePieces())
}

/** Undefined until walked, one walk at a time per `asker`. Read in a computed, it re-runs once the walk is done.
 * Call from a component's setup, which picks its shell's walks. */
export function useIdlePieces(): PiecesWhenIdle {
  return (hasInjectionContext() ? inject(idlePiecesKey, undefined) : undefined) ?? pageWalks
}
