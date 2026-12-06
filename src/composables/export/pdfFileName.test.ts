import { describe, expect, it } from 'vitest'
import { createProject } from '../../domain/createProject'
import { en } from '../../i18n/en'
import { exportFileName } from './pdfFileName'

const named = (technique: 'loom' | 'brick', techniqueSettings?: Record<string, number>) =>
  createProject({ name: 'Summer', technique, techniqueSettings, beadId: 'toho/cube/1.5mm', size: { width: 15, height: 15, unit: 'mm' } })

describe('exportFileName', () => {
  it('says the Technique, and a Drop only when it is not a single one', () => {
    expect(exportFileName(named('brick', { brickDrop: 2 }), 'png', en)).toBe('summer_brick-stitch-2-drop.png')
    expect(exportFileName(named('brick', { brickDrop: 1 }), 'png', en)).toBe('summer_brick-stitch.png')
    expect(exportFileName(named('loom'), 'pdf', en, ['cover'])).toBe('summer_loom_cover.pdf')
  })
})
