import { afterEach, describe, expect, it } from 'vitest'
import { mountAt, unmountAll } from '../testUtils/browserFit'
import StagePath from './StagePath.vue'

afterEach(unmountAll)

describe('the stage path’s thread', () => {
  it.each([1280, 390, 320])('stays inside its row at %ipx, so the page never scrolls sideways', async (width) => {
    const { root } = await mountAt(StagePath, { stages: [1, 2, 3, 4].map((stage) => ({ stage, articles: [] })) }, { locale: 'en', width, text: false })
    const row = root.querySelector('.stage-path')!.getBoundingClientRect()
    const thread = root.querySelector('.stage-path__thread')!.getBoundingClientRect()
    expect(thread.width).toBeGreaterThan(row.width * 0.5)
    expect(thread.right).toBeLessThanOrEqual(row.right + 1)
  })
})
