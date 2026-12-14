import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { en } from '../../i18n/en'
import { useDefaultMakerName } from './useDefaultMakerName'

function setup(filled = 2) {
  const deps = {
    makerName: ref(''),
    fillMakerName: vi.fn(() => filled),
    showToast: vi.fn(),
    messages: () => en,
    locale: () => 'en' as const,
  }
  return { ...deps, ...useDefaultMakerName(deps) }
}

describe('useDefaultMakerName', () => {
  it('keeps the trimmed name, fills the Projects without one and says how many', () => {
    const flow = setup()
    flow.onSave('  Ada ')
    expect(flow.makerName.value).toBe('Ada')
    expect(flow.fillMakerName).toHaveBeenCalledWith('Ada')
    expect(flow.showToast).toHaveBeenCalledWith('maker-name-added', 'Name added to 2 Projects.', 'success')
  })

  it('says nothing when every Project already has a name', () => {
    const flow = setup(0)
    flow.onSave('Ada')
    expect(flow.showToast).not.toHaveBeenCalled()
  })

  it('clearing the name touches no Project', () => {
    const flow = setup()
    flow.onSave('  ')
    expect(flow.makerName.value).toBe('')
    expect(flow.fillMakerName).not.toHaveBeenCalled()
  })
})
