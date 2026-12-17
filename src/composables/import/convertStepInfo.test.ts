import { describe, expect, it } from 'vitest'
import { en } from '../../i18n/en'
import { sectionText, stepInfoOf } from './convertStepInfo'

const words = en.convertImage.wizard
const keyboard = { onCanvas: false, touch: false, pasteKey: '⌘V' }

describe('a converter step\'s Step info texts (ticket 1388)', () => {
  it('names the paste key in Picture\'s overview with a keyboard, and none on touch', () => {
    expect(stepInfoOf(words, 'picture', keyboard).overview).toContain('paste one with ⌘V.')
    expect(stepInfoOf(words, 'picture', { ...keyboard, touch: true }).overview).toBe(words.stepInfo.picture.overviewTouch)
  })

  it('gives Crop the same picture section as Picture, one text', () => {
    expect(stepInfoOf(words, 'crop', keyboard).entries).toEqual(stepInfoOf(words, 'picture', keyboard).entries)
    expect(stepInfoOf(words, 'crop', keyboard).entries).toEqual([{ label: words.pictureLabel, text: words.stepInfo.picture.picture }])
  })

  it('gives Grid on the Canvas its own texts: the locked bead line and the Canvas\'s size', () => {
    const onCanvas = stepInfoOf(words, 'grid', { ...keyboard, onCanvas: true })
    expect(onCanvas.overview).toBe(words.stepInfo.gridOnCanvas.overview)
    expect(onCanvas.entries.map((entry) => entry.text)).toEqual([words.grid.locked, words.stepInfo.gridOnCanvas.size])
    expect(sectionText(words, 'size', true)).toBe(words.stepInfo.gridOnCanvas.size)
  })

  it('titles each step with its name and lists its sections in the panel\'s order', () => {
    const background = stepInfoOf(words, 'background', keyboard)
    expect(background.title).toBe(words.steps.names.background)
    expect(background.entries.map((entry) => entry.label)).toEqual([words.background, words.backgroundToolSection])
  })
})
