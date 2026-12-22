// A panel closed by a press outside leaves focus where that press put it: handing it back to the opener would make
// Space press that button instead of panning the canvas. Escape and the close button still hand focus back.
export function usePressClosed() {
  let closed = false
  return {
    /** Call just before the panel emits its close for a press outside it. */
    markPressClosed() {
      closed = true
    },
    wasPressClosed() {
      return closed
    },
  }
}
