import { computed, readonly, ref, type Ref } from 'vue'
import { beadColorFilterCounts, filterBeadColors } from '../../domain/beadColorFilter'
import { FINISHES, type Finish } from '../../domain/colorCatalog'
import type { ColorSource, TargetColor } from '../../domain/convertColors'

export interface ConvertFinishesDeps {
  start?: readonly Finish[]
  source: Ref<ColorSource>
  /** Under Exact, the Bead's catalog's codes, so the list still opens. */
  sourceTargets: Ref<readonly TargetColor[]>
}

/** None kept is every Finish ticked. Under Exact the ticks are kept and change nothing. */
export function useConvertFinishes({ start = [], source, sourceTargets }: ConvertFinishesDeps) {
  const finishes = ref<Finish[]>(FINISHES.filter((finish) => start.includes(finish)))
  const present = computed(() => {
    const had = new Set(sourceTargets.value.map((target) => target.finish))
    return FINISHES.filter((finish) => had.has(finish))
  })
  /** None of them is all of them. */
  const narrowed = computed(() => finishes.value.filter((finish) => present.value.includes(finish)))
  const applied = computed<Finish[]>(() => (source.value === 'exact' || narrowed.value.length === present.value.length ? [] : narrowed.value))
  const targets = computed(() => (applied.value.length > 0 ? filterBeadColors(sourceTargets.value, { families: [], finishes: applied.value }) : [...sourceTargets.value]))
  const options = computed(() => {
    const counts = beadColorFilterCounts(sourceTargets.value, { families: [], finishes: finishes.value }).finishes
    return present.value.map((finish) => ({ finish, on: narrowed.value.length === 0 || narrowed.value.includes(finish), count: counts.get(finish) ?? 0 }))
  })
  return {
    finishes: readonly(finishes),
    options,
    targets,
    codesLeft: computed(() => targets.value.length),
    /** None when all are ticked, and none under Exact. */
    applied,
    /** No more colors than the codes ticked Finishes leave. */
    asked: (colors: number) => (applied.value.length > 0 ? Math.min(colors, targets.value.length) : colors),
    /** Every one ticked, or none, is kept as all. */
    toggle(finish: Finish) {
      const ticked = options.value.filter((option) => option.on).map((option) => option.finish)
      const next = ticked.includes(finish) ? ticked.filter((item) => item !== finish) : [...ticked, finish]
      finishes.value = next.length === present.value.length ? [] : FINISHES.filter((item) => next.includes(item))
    },
    clear: () => (finishes.value = []),
  }
}
