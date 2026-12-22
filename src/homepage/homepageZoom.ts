import { onBeforeUnmount, onMounted, ref, readonly, type Ref } from 'vue'
import { stepZoom } from '../domain/grid'

/** Of the page's content, not the Project canvas. */
export const HOMEPAGE_MIN_ZOOM_PERCENT = 75
export const HOMEPAGE_MAX_ZOOM_PERCENT = 200
const FIT_PERCENT = 100
const STORAGE_KEY = 'openbeads:homepage-zoom'

function clampPercent(percent: number): number {
  return Math.min(HOMEPAGE_MAX_ZOOM_PERCENT, Math.max(HOMEPAGE_MIN_ZOOM_PERCENT, Math.round(percent)))
}

/** Fit when nothing readable is stored. */
function loadPercent(): number {
  try {
    const stored = Number(localStorage.getItem(STORAGE_KEY))
    return Number.isFinite(stored) && stored > 0 ? clampPercent(stored) : FIT_PERCENT
  } catch {
    return FIT_PERCENT
  }
}

function savePercent(percent: number) {
  try {
    localStorage.setItem(STORAGE_KEY, String(percent))
  } catch {
    // Nowhere to remember it: the zoom lasts until the page closes.
  }
}

/** Stepped by the editor's 10% rungs, remembered on this device; Fit is 100%. */
export function useHomepageZoom(): {
  percent: Readonly<Ref<number>>
  zoomIn: () => void
  zoomOut: () => void
  reset: () => void
} {
  const percent = ref(loadPercent())
  function set(next: number) {
    percent.value = clampPercent(next)
    savePercent(percent.value)
  }
  return {
    percent: readonly(percent),
    zoomIn: () => set(stepZoom(percent.value / 100, 1) * 100),
    zoomOut: () => set(stepZoom(percent.value / 100, -1) * 100),
    reset: () => set(FIT_PERCENT),
  }
}

/** A 13–14" laptop's: the layout is made to fit it whole. */
const FIT_SCREEN = { width: 1440, height: 900 }
const MOST_SCALE = 4 / 3

/** The smaller of the window's width and height against FIT_SCREEN's. The zoom's Fit is this size. @internal
 * Exported for the test of the rule, which tries screens no browser test opens. */
export function homepageScale(width: number, height: number): number {
  const scale = Math.min(width / FIT_SCREEN.width, height / FIT_SCREEN.height)
  return Number.isFinite(scale) ? Math.min(MOST_SCALE, Math.max(1, scale)) : 1
}

/** Regrown at once as the window is resized. */
export function useHomepageScale(): Readonly<Ref<number>> {
  const measure = () => homepageScale(window.innerWidth, window.innerHeight)
  const scale = ref(measure())
  const onResize = () => (scale.value = measure())
  onMounted(() => window.addEventListener('resize', onResize))
  onBeforeUnmount(() => window.removeEventListener('resize', onResize))
  return readonly(scale)
}
