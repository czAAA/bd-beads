import { computed, ref, shallowRef, type Ref } from 'vue'
import { FREE_GROWTH, FREE_START_ROWS, freeListHeight, freeListRoom, freeStartRows, type FreeListMeasure } from './freeGrowth'

export interface FreeGrowthDeps {
  section: Ref<HTMLElement | undefined>
  freeWindow: () => HTMLElement | undefined
  freeTile: () => HTMLElement | undefined
  /** The tile is measured in screen px and drawn in its own. */
  zoom: () => number
}

/** From the page when it has one (a scroll can't take a CSS value), else the default. */
function designNumber(name: string, fallback: number): number {
  const value = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name))
  return Number.isFinite(value) ? value : fallback
}

/** `--section-scale` while it turns in or out, so it is measured as it will stand. */
function turnScale(el: HTMLElement): number {
  const scale = /^matrix\(([^,]+),/.exec(getComputedStyle(el).transform)?.[1]
  return scale ? Number.parseFloat(scale) : 1
}

/** The section says how far it has scrolled; this says how tall the list is and how far the section must reach. */
export function useFreeGrowth({ section, freeWindow, freeTile, zoom }: FreeGrowthDeps) {
  const measure = shallowRef<FreeListMeasure>()
  let growth = FREE_GROWTH
  /** In its own px. */
  const offset = ref(0)
  const height = computed(() => measure.value && freeListHeight(measure.value, offset.value, growth))
  const open = computed(() => !!measure.value && height.value! >= measure.value.full - 0.5)
  /** How much further than its room the section scrolls, in its own px. */
  const room = computed(() => (measure.value ? Math.ceil(freeListRoom(measure.value)) : 0))

  /** The list's height and the plans' scroll are left out, so it can be measured at any time. */
  function remeasure() {
    const plansEl = section.value
    const windowEl = freeWindow()
    const tileEl = freeTile()
    const listEl = windowEl?.firstElementChild
    if (!plansEl || !windowEl || !tileEl || !listEl?.children.length) {
      // No tile to grow (Free to use): the section reaches no further.
      measure.value = undefined
      return
    }
    growth = designNumber('--free-growth', FREE_GROWTH)
    const least = Math.round(designNumber('--free-start-rows', FREE_START_ROWS))
    const scale = zoom() * turnScale(plansEl)
    const plans = plansEl.getBoundingClientRect()
    const shownList = windowEl.getBoundingClientRect()
    const list = listEl.getBoundingClientRect()
    const tile = tileEl.getBoundingClientRect()
    const place = {
      viewport: plans.height / scale,
      top: (shownList.top - plans.top) / scale + offset.value,
      below: (tile.bottom - shownList.bottom) / scale,
    }
    // As laid out, whatever height the list is shown at.
    const rowBottoms = [...listEl.children].map((row) => (row.getBoundingClientRect().bottom - list.top) / scale)
    measure.value = {
      ...place,
      start: rowBottoms[freeStartRows(place, rowBottoms, least) - 1]!,
      full: list.height / scale,
    }
  }

  /** In its own px. */
  function scrolled(px: number) {
    offset.value = Math.max(0, px)
  }

  return { height, open, room, remeasure, scrolled }
}
