import { onTestFinished, vi } from 'vitest'

// Everything here is put back by itself when the test ends, however it ends, and after every `afterEach`: the setup's
// unmount still finds the timers and frames its component asked for. A test that fakes both fakes the timers first, or
// they take the frames over.

/** Fakes the timers and the clock; `vi.advanceTimersByTime` moves them. */
export function fakeTimers(config?: Parameters<typeof vi.useFakeTimers>[0]): void {
  vi.useFakeTimers(config)
  onTestFinished(() => void vi.useRealTimers())
}

/** Animation frames that come only when the test calls the function given back: it runs those asked for so far, at the
 * frame time given, and says how many there were. */
export function fakeFrames(): (time?: number) => number {
  const waiting = new Map<number, FrameRequestCallback>()
  let last = 0
  replaceFrames((callback) => (waiting.set(++last, callback), last), (id) => void waiting.delete(id))
  return (time = 0) => {
    const due = [...waiting.values()]
    waiting.clear()
    due.forEach((callback) => callback(time))
    return due.length
  }
}

/** Animation frames that come by themselves, each as a timer of 0 ms: a real one, or with `fakeTimers` a fake one. */
export function timedFrames(): void {
  replaceFrames((callback) => Number(setTimeout(() => callback(0), 0)), (id) => clearTimeout(id))
}

function replaceFrames(ask: typeof requestAnimationFrame, cancel: typeof cancelAnimationFrame): void {
  const had = 'requestAnimationFrame' in globalThis
  const { requestAnimationFrame, cancelAnimationFrame } = globalThis
  Object.assign(globalThis, { requestAnimationFrame: ask, cancelAnimationFrame: cancel })
  onTestFinished(() => {
    if (had) Object.assign(globalThis, { requestAnimationFrame, cancelAnimationFrame })
    // Absent, as in Node and on the `page` setup's page: there the Drawing surface draws at once.
    else for (const name of ['requestAnimationFrame', 'cancelAnimationFrame']) Reflect.deleteProperty(globalThis, name)
  })
}
