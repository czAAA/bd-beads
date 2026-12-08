import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import ProjectsLibrary from './ProjectsLibrary.vue'
import AppTooltip from '../ui/AppTooltip.vue'
import { createProject } from '../../domain/createProject'
import type { Project } from '../../domain/project'
import { en } from '../../i18n/en'
import { withLayers } from '../../testUtils/layerFields'
import { countingBeads } from '../../testUtils/countingBeads'
import { PIECE_WALK_LIMIT } from '../../domain/openingLimits'
import type { SealedProject } from '../../domain/sealedProject'

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('openbeads:locale', 'en')
})

const make = (name: string, extra: Partial<Parameters<typeof createProject>[0]> = {}) =>
  createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name, size: { width: 4, height: 4, unit: 'beads' }, ...extra })
const first = make('Moth', { makerName: 'Ada' })
const second = make('Fern')
const noFrame = (project: Project): Project => (withLayers(project, { frame: undefined }))

/** The Pieces (or dates) Tooltip of a tag: the one round its last line. */
const tipOf = (row: { findAllComponents: (c: typeof AppTooltip) => { find: (s: string) => { exists: () => boolean }; props: () => unknown }[] }) =>
  (row.findAllComponents(AppTooltip).find((tip) => tip.find('[data-testid="project-line"]').exists())!.props() as { name: string }).name

function mountLibrary(props: Record<string, unknown> = {}) {
  return mount(ProjectsLibrary, { props: { projects: [first, second], ...props }, global: { stubs: { ProjectThumbnail: true } } })
}

describe('ProjectsLibrary (ticket 0553)', () => {
  it('lists each project with its name over its Frame size, last save and maker, newest first; its Pieces in a Tooltip (ticket 0982)', () => {
    const rows = mountLibrary({ projects: [{ ...first, savedAt: Date.UTC(2026, 10, 12, 12) }, second] }).findAll('[data-testid="project-item"]')
    expect(rows).toHaveLength(2)
    expect(rows[0]!.text()).toContain('Moth')
    expect(rows[0]!.get('[data-testid="project-line"]').text()).toBe('4 × 4 beads · saved Nov 12 · Ada')
    expect(tipOf(rows[0]!)).toBe('0 pieces')
    expect(rows[0]!.find('[data-testid="project-pieces"]').exists()).toBe(false)
    expect(rows[1]!.text()).not.toContain('Ada')
  })

  it('leaves the size out for a Project with no Frame, and rings the open one', () => {
    const wrapper = mountLibrary({ projects: [first, noFrame(second)], activeProjectId: first.id })
    const rows = wrapper.findAll('[data-testid="project-item"]')
    expect(rows[0]!.get('[data-testid="project-line"]').text()).toContain('4 × 4 beads · saved ')
    expect(rows[1]!.get('[data-testid="project-line"]').text()).toMatch(/^saved \w+ \d+$/)
    expect(rows[0]!.get('.paper-tag').classes()).toContain('paper-tag--active')
    expect(rows[1]!.get('.paper-tag').classes()).not.toContain('paper-tag--active')
  })

  it('opens a project from a press on its facts line too, not only on the tag behind it', async () => {
    const wrapper = mountLibrary()
    await wrapper.get('[data-testid="project-line"]').trigger('click')
    expect(wrapper.emitted('select')).toEqual([[first.id]])
  })

  it('opens a project on a press and asks to remove it from its ×', async () => {
    const wrapper = mountLibrary()
    const button = wrapper.get(`[data-testid="select-project-${first.id}"]`)
    // Named by the words it shows (ticket 0940), the Frame's size among them (ticket 0982).
    expect(button.attributes('aria-label')).toMatch(/^Moth Loom · TOHO Cube 4 × 4 beads · saved \w+ \d+ · Ada$/)
    await button.trigger('click')
    await wrapper.get(`[data-testid="remove-project-${first.id}"]`).trigger('click')
    expect(wrapper.emitted('select')).toEqual([[first.id]])
    expect(wrapper.emitted('remove')).toEqual([[first.id]])
  })

  it('exports all and takes an import, each naming .openbeads', async () => {
    const wrapper = mountLibrary()
    expect(wrapper.get('[data-testid="menu-import"]').text()).toContain('.openbeads')
    await wrapper.get('[data-testid="menu-export-all"]').trigger('click')
    expect(wrapper.get('[data-testid="menu-export-all"]').text()).toContain('.openbeads')
    expect(wrapper.emitted('exportAll')).toHaveLength(1)
  })

  it('offers Delete all only where asked, under Save all and above the rule, never at the foot of the list (ticket 0984)', async () => {
    expect(mountLibrary().find('[data-testid="menu-delete-all"]').exists()).toBe(false)
    const wrapper = mountLibrary({ deletesAll: true })
    const row = wrapper.get('[data-testid="menu-delete-all"]')
    const rule = wrapper.get('.projects-library__rule')
    expect(wrapper.get('[data-testid="menu-export-all"]').element.compareDocumentPosition(row.element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(row.element.compareDocumentPosition(rule.element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await row.trigger('click')
    expect(wrapper.emitted('deleteAll')).toHaveLength(1)
    expect(mountLibrary({ projects: [], deletesAll: true }).get('[data-testid="menu-delete-all"]').attributes('aria-disabled')).toBe('true')
  })

  it('says there are none yet, and cannot export', () => {
    const wrapper = mountLibrary({ projects: [] })
    expect(wrapper.get('[data-testid="project-list-empty"]').text()).toContain(en.projects.emptyTitle)
    expect(wrapper.get('[data-testid="project-list-empty"]').text()).toContain(en.projects.emptyBody)
    expect(wrapper.get('[data-testid="menu-export-all"]').attributes('aria-disabled')).toBe('true')
  })
})

describe('ProjectsLibrary with a huge Project (ticket 0716)', () => {
  // The idle walks share one queue across tests: each test runs on fake timers and leaves none waiting.
  beforeEach(() => void vi.useFakeTimers())
  afterEach(async () => {
    await walkDrained()
    vi.useRealTimers()
  })

  /** Runs the walk's chained idle moments (three, for the huge layer) to the end: round by round, so a timer loop
   * another file left running on the shared page cannot make `runAllTimersAsync` spin and abort (ticket 0705's CI). */
  async function walkDrained() {
    for (let round = 0; round < 50 && vi.getTimerCount() > 0; round++) await vi.runOnlyPendingTimersAsync()
  }

  /** Mounted from a host, so the mount itself reads nothing of the Projects it is handed. */
  function mountHosted(props: Record<string, unknown>) {
    return mount(defineComponent({ setup: () => () => h(ProjectsLibrary, props as never) }), { global: { stubs: { ProjectThumbnail: true } } })
  }

  /** `rows` solid rows of 1 000 beads on the Canvas, behind a counter of what is read. */
  function huge(rows: number, name = 'Huge') {
    const solid = Object.fromEntries(Array.from({ length: rows }, (_row, row) => [row, Object.fromEntries(Array.from({ length: 1000 }, (_cell, column) => [column, '#1a1a1a']))]))
    const counted = countingBeads(solid)
    return { project: withLayers(make(name), { beads: counted.beads }), reads: counted.reads }
  }

  it('walks no Piece on mount for a layer over 250 000 beads: the count waits for idle time behind a placeholder', () => {
    // Seeing it is over the walk limit and under the size gate lists the layer's beads at most twice; a walk reads
    // each bead and its eight neighbours.
    const { project, reads } = huge(260)
    reads.beads = 0

    const row = mountHosted({ projects: [project] }).get('[data-testid="project-item"]')

    expect(tipOf(row)).toBe(en.projects.countingPieces)
    expect(reads.beads).toBeLessThanOrEqual(PIECE_WALK_LIMIT + 1000 + 260_000)
  })

  it('shows the count once the idle walk is in', async () => {
    const { project } = huge(260)
    const wrapper = mountHosted({ projects: [project] })
    await walkDrained()
    await nextTick()
    expect(tipOf(wrapper)).toBe('1 piece')
  })

  it('lists a sealed Project by its name, dates and bead count, with no thumbnail and no Piece count, among the rest by last save', async () => {
    const sealed: SealedProject = { id: 'big', name: 'Black fill', createdAt: Date.UTC(2026, 9, 1, 12), updatedAt: Date.UTC(2026, 9, 30, 12), savedAt: Date.UTC(2026, 9, 30, 12), layerBeads: [31_771_024, 440], beads: 31_771_464, stored: '{}' }
    const older = { ...first, savedAt: 1 }

    const wrapper = mountLibrary({ projects: [older], sealed: [sealed] })
    const [row] = wrapper.findAll('[data-testid="project-item"]')

    expect(row!.text()).toContain('Black fill')
    expect(row!.get('[data-testid="project-line"]').text()).toBe('31\u00a0771\u00a0464 beads · saved Oct 30')
    expect(tipOf(row!)).toBe('made Oct 1, 2026 · saved Oct 30, 2026')
    expect(row!.find('[data-testid="project-sealed"]').exists()).toBe(true)
    await row!.get('[data-testid="select-project-big"]').trigger('click')
    await row!.get('[data-testid="remove-project-big"]').trigger('click')
    expect(wrapper.emitted('select')).toEqual([['big']])
    expect(wrapper.emitted('remove')).toEqual([['big']])
  })
})

describe('ProjectsLibrary with a Shelf (spec 1284)', () => {
  const motif = (id: string, technique: 'loom' | 'peyote' = 'loom') => ({ id, name: id, technique, gridSettings: {}, beadId: 'toho-cube-1.5mm', cells: [{ row: 0, column: 0, color: '#e63746' }], codes: {}, addedAt: Date.UTC(2026, 10, 12, 12) })
  const shelf = [motif('Rose'), motif('Leaf'), motif('Wave', 'peyote')]
  const mountShelf = () => mountLibrary({ shelf, activeProjectId: first.id })

  it('says what a Motif is, and its section how full it is', () => {
    const wrapper = mountShelf()
    expect(wrapper.get('[data-testid="shelf-section-loom"]').text()).toContain('2 / 10')
    expect(wrapper.get('[data-testid="motif-weave"]').text()).toBe('Loom · TOHO Cube')
    expect(wrapper.get('[data-testid="motif-line"]').text()).toBe('1 × 1 beads · saved Nov 12')
    expect(wrapper.find('[data-testid="paste-motif-Wave"]').exists()).toBe(false)
  })

  it('pastes, deletes and steps a Motif from its tag', async () => {
    const wrapper = mountShelf()
    await wrapper.get('[data-testid="paste-motif-Rose"]').trigger('click')
    await wrapper.get('[data-testid="remove-motif-Rose"]').trigger('click')
    await wrapper.get('[data-testid="motif-down-Rose"]').trigger('click')
    await wrapper.get('[data-testid="motif-up-Rose"]').trigger('click')
    expect(wrapper.emitted('pasteMotif')).toEqual([['Rose']])
    expect(wrapper.emitted('removeMotif')).toEqual([['Rose']])
    expect(wrapper.emitted('moveMotif')).toEqual([['Rose', 1]])
  })

  it('saves files and makes a Project from the Shelf and the library, without opening anything (ticket 1309)', async () => {
    const wrapper = mountShelf()
    await wrapper.get('[data-testid="save-motif-Rose"]').trigger('click')
    await wrapper.get('[data-testid="make-project-Rose"]').trigger('click')
    await wrapper.get('[data-testid="save-shelf"]').trigger('click')
    await wrapper.get(`[data-testid="save-project-file-${first.id}"]`).trigger('click')
    expect(wrapper.emitted('saveMotifFile')).toEqual([['Rose']])
    expect(wrapper.emitted('makeProject')).toEqual([['Rose']])
    expect(wrapper.emitted('saveShelf')).toHaveLength(1)
    expect(wrapper.emitted('saveProjectFile')).toEqual([[first.id]])
  })

  it('copies a Motif from its tag like a press does', async () => {
    const wrapper = mountShelf()
    await wrapper.get('[data-testid="copy-motif-Rose"]').trigger('click')
    expect(wrapper.emitted('pasteMotif')).toEqual([['Rose']])
  })

  it('adds a Motif as a Frame while a Project is open, disabled with its reason when the Project is full, and offered to none without one', async () => {
    const wrapper = mountLibrary({ shelf, activeProjectId: first.id, addFrame: {} })
    await wrapper.get('[data-testid="add-motif-frame-Rose"]').trigger('click')
    expect(wrapper.emitted('addMotifFrame')).toEqual([['Rose']])
    await wrapper.setProps({ addFrame: { off: 'Full' } })
    await wrapper.get('[data-testid="add-motif-frame-Rose"]').trigger('click')
    expect(wrapper.emitted('addMotifFrame')).toHaveLength(1)
    await wrapper.setProps({ addFrame: undefined })
    expect(wrapper.find('[data-testid="add-motif-frame-Rose"]').exists()).toBe(false)
  })

  it('takes a press on a Motif of another Technique than the open layer’s (ticket 1293)', async () => {
    const wrapper = mountShelf()
    await wrapper.get('[data-testid="shelf-section-peyote"] button').trigger('click')
    await wrapper.get('[data-testid="paste-motif-Wave"]').trigger('click')
    expect(wrapper.emitted('pasteMotif')).toEqual([['Wave']])
  })

  it('searches both lists by name, with reordering off, and says when nothing is found', async () => {
    const wrapper = mountShelf()
    await wrapper.get('[data-testid="library-search"]').setValue('wav')
    expect(wrapper.find('[data-testid="library-projects"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="shelf-section-loom"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="motif-down-Wave"]').attributes('aria-disabled')).toBe('true')
    await wrapper.get('[data-testid="library-search"]').setValue('zzz')
    expect(wrapper.get('[data-testid="library-nothing"]').text()).toBe('Nothing named “zzz”')
  })

  it('renames a Project from its tag’s pencil, open or not', async () => {
    const wrapper = mountLibrary({ activeProjectId: first.id })
    await wrapper.get(`[data-testid="rename-project-${second.id}-edit"]`).trigger('click')
    await wrapper.get(`[data-testid="rename-project-${second.id}-input"]`).setValue('Bracken')
    await wrapper.get(`[data-testid="rename-project-${second.id}-form"]`).trigger('submit')
    expect(wrapper.emitted('rename')).toEqual([[second.id, 'Bracken']])
  })
})
