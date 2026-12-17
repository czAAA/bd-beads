import { computed, ref, shallowRef, type Ref } from 'vue'

/** The stepped converter's six steps, in their order (ConvertImage card D1, tickets 1350, 1353). */
export const CONVERT_STEPS = ['picture', 'crop', 'grid', 'background', 'colors', 'colorByColor'] as const
export type ConvertStep = (typeof CONVERT_STEPS)[number]

/** The first step that shows beads; before it the stage shows the picture. */
const FIRST_BEADS_STEP: ConvertStep = 'background'

/** Which step the converter is on and which it has been to, forgetting the ones past a step it goes back to (StepFooter card): every step can be reached once a picture
 * is read, none past the first before. */
export function useConvertSteps({ hasPicture }: { hasPicture: Readonly<Ref<boolean>> }) {
  const step = ref<ConvertStep>('picture')
  const visited = shallowRef<ReadonlySet<ConvertStep>>(new Set(['picture']))
  const index = computed(() => CONVERT_STEPS.indexOf(step.value))

  /** Whether a step can be gone to now. */
  const reachable = (to: ConvertStep) => to === 'picture' || hasPicture.value

  function goTo(to: ConvertStep) {
    if (!reachable(to) || to === step.value) return
    // Going back greys the steps past the target again; going forward colors the target.
    const kept = CONVERT_STEPS.indexOf(to) < index.value ? [...visited.value].filter((s) => CONVERT_STEPS.indexOf(s) <= CONVERT_STEPS.indexOf(to)) : [...visited.value]
    visited.value = new Set([...kept, to])
    step.value = to
  }
  const move = (by: -1 | 1) => {
    const to = CONVERT_STEPS[index.value + by]
    if (to) goTo(to)
  }

  return {
    step,
    index,
    visited,
    reachable,
    goTo,
    next: () => move(1),
    back: () => move(-1),
    showsBeads: computed(() => index.value >= CONVERT_STEPS.indexOf(FIRST_BEADS_STEP)),
  }
}
