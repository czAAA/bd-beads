import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { useConvertSteps } from './useConvertSteps'

describe('useConvertSteps (ticket 1353)', () => {
  it('shuts every step after the first until a picture is read', () => {
    const hasPicture = ref(false)
    const steps = useConvertSteps({ hasPicture })
    steps.next()
    steps.goTo('colorByColor')
    expect(steps.step.value).toBe('picture')

    hasPicture.value = true
    steps.goTo('colorByColor')
    expect(steps.step.value).toBe('colorByColor')
  })

  it('walks the six steps in order, remembers which were visited, and shows beads from the fourth', () => {
    const steps = useConvertSteps({ hasPicture: ref(true) })
    steps.back()
    steps.next()
    steps.next()
    expect([steps.step.value, steps.showsBeads.value]).toEqual(['grid', false])
    steps.next()
    expect([steps.step.value, steps.showsBeads.value]).toEqual(['background', true])
    steps.goTo('crop')
    expect([...steps.visited.value]).toEqual(['picture', 'crop'])
    steps.goTo('colors')
    expect([...steps.visited.value]).toEqual(['picture', 'crop', 'colors'])
    steps.goTo('grid')
    steps.next()
    steps.back()
    expect([...steps.visited.value]).toEqual(['picture', 'crop', 'grid'])
  })
})
