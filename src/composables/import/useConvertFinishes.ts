import { computed, readonly, ref, type Ref } from 'vue'
import { beadColorFilterCounts, filterBeadColors } from '../../domain/beadColorFilter'
import { FINISHES, type Finish } from '../../domain/colorCatalog'
import type { ColorSource, TargetColor } from '../../domain/convertColors'

/** What the Finish row reads: the source, and the codes the source names before it. */
export interface ConvertFinishesDeps {
  /** The device's last Finishes (ticket 0893), none for every Finish. */
  start?: readonly Finish[]
  source: Ref<ColorSource>
  /** The codes of the catalog in hand: what the Finishes keep a part of, and what the list counts. Under Exact, the
   * Bead's catalog's, so the list still opens. */
  sourceTargets: Ref<readonly TargetColor[]>
}

/** The match kept to the ticked Finishes (tickets 0901, 1356), through the Palette popover's own filter. Finish is
 * always on: none kept is every Finish ticked. Under Exact the ticks are kept and change nothing. */
export function useConvertFinishes({ start = [], source, sourceTargets }: ConvertFinishesDeps) {
  const finishes = ref<Finish[]>(FINISHES.filter((finish) => start.includes(finish)))
  /** The Finishes the catalog in hand has, in the shared order. */
  const present = computed(() => {
    const had = new Set(sourceTargets.value.map((target) => target.finish))
    return FINISHES.filter((finish) => had.has(finish))
  })
  /** The kept ones this catalog has; none of them is all of them. */
  const narrowed = computed(() => finishes.value.filter((finish) => present.value.includes(finish)))
  const applied = computed<Finish[]>(() => (source.value === 'exact' || narrowed.value.length === present.value.length ? [] : narrowed.value))
  const targets = computed(() => (applied.value.length > 0 ? filterBeadColors(sourceTargets.value, { families: [], finishes: applied.value }) : [...sourceTargets.value]))
  /** The Finish list's check lines, each with its live count among the source's codes. */
  const options = computed(() => {
    const counts = beadColorFilterCounts(sourceTargets.value, { families: [], finishes: finishes.value }).finishes
    return present.value.map((finish) => ({ finish, on: narrowed.value.length === 0 || narrowed.value.includes(finish), count: counts.get(finish) ?? 0 }))
  })
  return {
    finishes: readonly(finishes),
    options,
    /** The codes the match may use: the source's in a ticked Finish. */
    targets,
    /** How many codes that leaves ("412 bead colors in size 11/0"). */
    codesLeft: computed(() => targets.value.length),
    /** The Finishes that narrow the match now: none when all are ticked, and none under Exact. */
    applied,
    /** The colors a reduction is asked for: no more than the codes ticked Finishes leave (ticket 0901). */
    asked: (colors: number) => (applied.value.length > 0 ? Math.min(colors, targets.value.length) : colors),
    /** Ticks or unticks a Finish. Every one ticked, or none, is kept as all. */
    toggle(finish: Finish) {
      const ticked = options.value.filter((option) => option.on).map((option) => option.finish)
      const next = ticked.includes(finish) ? ticked.filter((item) => item !== finish) : [...ticked, finish]
      finishes.value = next.length === present.value.length ? [] : FINISHES.filter((item) => next.includes(item))
    },
    /** Clear filters: every Finish ticked again. */
    clear: () => (finishes.value = []),
  }
}
