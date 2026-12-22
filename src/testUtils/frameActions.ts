import type { VueWrapper } from '@vue/test-utils'
import { vi } from 'vitest'
import type { FrameActions } from '../components/canvas/frameActions'

/** A Frame's actions as spies: each notes its calls and does nothing. */
export const spyFrameActions = (): FrameActions => ({
  mirror: vi.fn(),
  rotate: vi.fn(),
  toggleEdit: vi.fn(),
  addToShelf: vi.fn(),
  remove: vi.fn(),
  toggleExpand: vi.fn(),
  openExport: vi.fn(),
  exportPng: vi.fn(),
  exportPdf: vi.fn(),
  saveMotifFile: vi.fn(),
  rename: vi.fn(),
  saveMakerName: vi.fn(),
  setTechnique: vi.fn(),
  setSetting: vi.fn(),
  replaceBead: vi.fn(),
  setLetters: vi.fn(),
  setBackground: vi.fn(),
  step: vi.fn(),
  resize: vi.fn(),
  setSettings: vi.fn(),
  settleSettings: vi.fn(),
  moveRow: vi.fn(),
  resetProgress: vi.fn(),
  toggleRowHighlight: vi.fn(),
})

/** What a component mounted with those spies called `action` with, a call an entry. */
export const actionCalls = (wrapper: VueWrapper, action: keyof FrameActions): unknown[][] => vi.mocked((wrapper.props() as { actions: FrameActions }).actions[action]).mock.calls
