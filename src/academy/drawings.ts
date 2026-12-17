import type { Component } from 'vue'
import NeedleThroughBead from './NeedleThroughBead.vue'

// The HandDrawn drawings an Article may name with `::drawing[name]` (ticket 1396; HandDrawn card): one entry each. A
// name no entry has fails articles.test.ts, so a drawing is never shown blank.
export const DRAWINGS: Record<string, Component> = {
  'needle-through-bead': NeedleThroughBead,
}
