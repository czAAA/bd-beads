import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import StarterSetup from './StarterSetup.vue'
import { createProject } from '../../domain/createProject'
import type { Project } from '../../domain/project'
import { starterById, type StarterId } from '../../domain/starters'
import { en } from '../../i18n/en'
import { chooseBeadInSection } from '../../testUtils/beadPicker'
import { choosePanelOption, panelOptionShown } from '../../testUtils/choosePanelOption'

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('openbeads:locale', 'en')
  // Beads and technique opened, as once on this device, so its Name and Layer settings can be set (ticket 0952).
  localStorage.setItem('openbeads:panel-sections-opened', 'starter:beads')
})

const mountSetup = (id: StarterId, project?: Project) => mount(StarterSetup, { props: { starter: starterById(id), ...(project ? { project } : {}) }, attachTo: document.body })
type Setup = ReturnType<typeof mountSetup>
const text = (wrapper: Setup, testId: string) => wrapper.get(`[data-testid="${testId}"]`).text()
/** Presses a stepper's button `times` times. */
const press = async (wrapper: Setup, testId: string, times = 1) => {
  for (let at = 0; at < times; at += 1) await wrapper.get(`[data-testid="${testId}"]`).trigger('click')
}

describe('the Starter setup', () => {
  it('opens on the design at its default size: the picture named for it, Name, the Frame\'s Layer settings, the size and its Estimated size', () => {
    const wrapper = mountSetup('triangle')
    expect(wrapper.get('[data-testid="starter-setup-picture"]').attributes()).toMatchObject({ role: 'img', 'aria-label': 'Triangle, with design' })
    expect(wrapper.get('[data-testid="starter-name-input"]').attributes('placeholder')).toBe('Triangle')
    expect(wrapper.find('[data-testid="starter-layer-settings"]').exists()).toBe(true)
    expect(text(wrapper, 'starter-size-value-rounds')).toBe('10')
    expect(text(wrapper, 'starter-size-label-rounds')).toContain('Rounds')
    expect(text(wrapper, 'starter-size-label-rounds')).toContain('from the centre')
    expect(text(wrapper, 'starter-estimate')).toMatch(/cm|mm/)
    expect(text(wrapper, 'starter-count')).toBe('165 beads')
  })

  it('has no chips, no Use design or Start empty, no notes and no Background (ticket 1336)', () => {
    for (const id of ['triangle', 'vFringe', 'ringStripes', 'bandPlaid']) {
      const wrapper = mountSetup(id)
      expect(wrapper.find('[data-testid^="starter-size-preset"]').exists(), id).toBe(false)
      expect(wrapper.find('[data-testid="starter-design"]').exists(), id).toBe(false)
      expect(wrapper.find('[data-testid="starter-design-note"]').exists(), id).toBe(false)
      expect(wrapper.find('[data-testid="starter-size-system"]').exists(), id).toBe(false)
      expect(wrapper.find('[data-testid="starter-pick-fit"]').exists(), id).toBe(false)
      expect(wrapper.find('[data-testid="starter-pick-fringeStyle"]').exists(), id).toBe(false)
      expect(wrapper.find('[data-testid="background-color-stone"]').exists(), id).toBe(false)
      wrapper.unmount()
    }
  })

  it('asks the sizes first, then Estimated size, then Beads and technique (ticket 0952)', () => {
    localStorage.removeItem('openbeads:panel-sections-opened')
    const wrapper = mountSetup('bandStripes')
    const order = ['starter-setup-picture', 'starter-size-width', 'starter-size-wrist', 'starter-estimate', 'starter-beads']
    const shown = wrapper.findAll(order.map((id) => `[data-testid="${id}"]`).join(', ')).map((each) => each.attributes('data-testid'))
    expect(shown).toEqual(order)
  })

  it('folds Name and the Layer settings under Beads and technique, its row showing the Name typed, the Technique and the Bead (ticket 0952)', async () => {
    localStorage.removeItem('openbeads:panel-sections-opened')
    const wrapper = mountSetup('bandStripes')
    const header = wrapper.get('[data-testid="starter-beads"] .panel-section__header')
    expect(header.attributes('aria-expanded')).toBe('false')
    expect(header.text()).toBe(`${en.starters.beadsAndTechnique}Peyote · Miyuki Delica 11/0`)
    expect(wrapper.find('[data-testid="starter-name-input"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="starter-layer-settings"]').exists()).toBe(false)
    await header.trigger('click')
    expect(header.attributes('aria-expanded')).toBe('true')
    await wrapper.get('[data-testid="starter-name-input"]').setValue('Summer')
    expect(wrapper.find('[data-testid="starter-layer-settings"]').exists()).toBe(true)
    await header.trigger('click')
    expect(header.text()).toBe(`${en.starters.beadsAndTechnique}Summer · Peyote · Miyuki Delica 11/0`)
  })

  it('redraws at any size at once, the picture and count following, with nothing turned off', async () => {
    const wrapper = mountSetup('triangle')
    await press(wrapper, 'starter-size-increase-rounds', 2)
    expect(text(wrapper, 'starter-size-value-rounds')).toBe('12')
    expect(wrapper.get('[data-testid="starter-setup-picture"]').attributes('aria-label')).toBe('Triangle, with design')
    expect(text(wrapper, 'starter-count')).toBe('234 beads')
  })

  it('asks for the Starter, its sizes, the name typed or else the Starter\'s, and the Frame\'s Layer settings', async () => {
    const wrapper = mountSetup('kite')
    await wrapper.get('form').trigger('submit')
    await wrapper.get('[data-testid="starter-name-input"]').setValue('  Wings ')
    await press(wrapper, 'starter-size-increase-rows')
    await wrapper.get('form').trigger('submit')
    const frame = { weave: { technique: 'peyote', techniqueSettings: { peyoteDrop: 1 } }, beadId: 'miyuki/delica/11-0', background: expect.anything() }
    expect(wrapper.emitted('submit')).toEqual([
      [{ sizes: { rows: 21 }, name: 'Kite', ...frame }],
      [{ sizes: { rows: 22 }, name: 'Wings', ...frame }],
    ])
  })

  it('offers a shape its Technique without Drop, which changes nothing on it, and an earring or a Ring its Drop (ticket 0872)', () => {
    for (const id of ['triangle', 'warpedSquare', 'kite', 'star', 'kaleidocycle']) {
      const wrapper = mountSetup(id)
      expect(wrapper.find('[data-testid="starter-technique"]').exists(), id).toBe(true)
      expect(wrapper.find('[data-testid="starter-peyote-drop"]').exists(), id).toBe(false)
      wrapper.unmount()
    }
    expect(mountSetup('vFringe').find('[data-testid="starter-brick-drop"]').exists()).toBe(true)
    expect(mountSetup('ringStripes').find('[data-testid="starter-peyote-drop"]').exists()).toBe(true)
  })

  it('pre-fills the Frame\'s Layer settings from the Starter, offering only the Techniques its shape supports (ticket 0671)', async () => {
    const wrapper = mountSetup('vFringe')
    expect(panelOptionShown(wrapper, 'starter-technique')).toBe(en.techniques.brick)
    expect(panelOptionShown(wrapper, 'bead-size')).toBe('11/0')
    await wrapper.get('[data-testid="starter-technique"] button[aria-haspopup]').trigger('click')
    expect(wrapper.findAll('[data-testid="starter-technique"] [role="menuitemradio"]').map((each) => each.text())).toEqual([en.techniques.brick, en.techniques.peyote, en.techniques.loom])
  })

  it('weaves an earring\'s top in another Technique, an even Width made odd for peyote with why (ticket 0814)', async () => {
    const wrapper = mountSetup('straightFringe')
    await press(wrapper, 'starter-size-increase-topWidth')
    await choosePanelOption(wrapper, 'starter-technique', 'peyote')
    expect(text(wrapper, 'starter-size-value-topWidth')).toBe('7')
    expect(text(wrapper, 'starter-width-note')).toBe('Width is now 7: a peyote top needs a middle column, so its Width is an odd number of columns, or of blocks on more than 1-drop.')
    expect(wrapper.find('[data-testid="starter-design-note"]').exists()).toBe(false)
  })

  it('makes each of the Frame\'s Layer settings changeable, the Estimated size and count following the Bead and Technique (ticket 0671)', async () => {
    const wrapper = mountSetup('ringStripes')
    expect(text(wrapper, 'starter-count')).toBe('≈ 252 beads · 72 rows round')
    await choosePanelOption(wrapper, 'starter-technique', 'loom')
    expect(text(wrapper, 'starter-count')).toBe('≈ 252 beads · 36 rows round')
    await chooseBeadInSection(wrapper, 'toho/cube/1.5mm')
    expect(text(wrapper, 'starter-estimate')).toBe('ø 17.2 mm inside · 10.5 mm wide')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('submit')![0]![0]).toMatchObject({ weave: { technique: 'loom' }, beadId: 'toho/cube/1.5mm' })
  })

  it('on an open Project asks no Name, its Frame\'s Layer settings still the Starter\'s, not the Canvas\'s', () => {
    const project = createProject({ technique: 'loom', beadId: 'toho/cube/1.5mm', name: 'Open' })
    const wrapper = mountSetup('warpedSquare', project)
    expect(wrapper.find('[data-testid="starter-name-input"]').exists()).toBe(false)
    expect(panelOptionShown(wrapper, 'starter-technique')).toBe(en.techniques.peyote)
    expect(panelOptionShown(wrapper, 'bead-size')).toBe('11/0')
    expect(text(wrapper, 'starter-count')).toBe('144 beads')
  })

  it('sets an earring\'s top and fringe, its Fringe style not among them (ticket 1336)', () => {
    const wrapper = mountSetup('vFringe')
    expect(['topWidth', 'topRows', 'fringeLength', 'fringeStep'].map((name) => text(wrapper, `starter-size-value-${name}`))).toEqual(['7', '7', '12', '2'])
    expect(text(wrapper, 'starter-size-label-topWidth')).toContain('beads in the widest row')
    const order = wrapper.findAll('[data-testid^="starter-size-label-"]').map((each) => each.attributes('data-testid'))
    expect(order).toEqual(['starter-size-label-topWidth', 'starter-size-label-topRows', 'starter-size-label-fringeLength', 'starter-size-label-fringeStep'])
    expect(text(wrapper, 'starter-size-label-fringeStep')).toContain('beads longer toward the middle')
    // A straight fringe has no V to slope (ticket 1431).
    expect(mountSetup('straightFringe').find('[data-testid="starter-size-fringeStep"]').exists()).toBe(false)
  })

  it('names a Diamond top\'s Fringe length by its middle strand and its Fringe step by how much lower each ends (ticket 1433)', () => {
    const wrapper = mountSetup('diamondTop')
    expect(text(wrapper, 'starter-size-label-fringeLength')).toContain('beads, middle strand')
    expect(text(wrapper, 'starter-size-label-fringeStep')).toContain('beads lower toward the middle')
    expect(text(mountSetup('vFringe'), 'starter-size-label-fringeLength')).toContain('beads, longest strand')
  })

  it('names a Slanted fringe\'s Fringe step by how much longer each strand is than the one before (ticket 1432)', () => {
    const wrapper = mountSetup('slantedFringe')
    expect(text(wrapper, 'starter-size-label-fringeLength')).toContain('beads, longest strand')
    expect(text(wrapper, 'starter-size-label-fringeStep')).toContain('beads longer, strand by strand')
  })

  it('says what a Long diamond\'s Body rows and Tail length count, and offers no other top any (ticket 1435)', async () => {
    const wrapper = mountSetup('longDiamond')
    expect(text(wrapper, 'starter-size-label-bodyRows')).toContain('full width, between the points')
    expect(text(wrapper, 'starter-size-label-tailLength')).toContain('beads past the strands beside it')
    expect(text(wrapper, 'starter-size-label-fringeLength')).toContain('beads, middle strand')
    await press(wrapper, 'starter-size-increase-bodyRows')
    expect(text(wrapper, 'starter-size-value-bodyRows')).toContain('16')
    expect(mountSetup('diamondTop').find('[data-testid="starter-size-value-bodyRows"]').exists()).toBe(false)
  })

  it('says an Arrowhead top\'s Lower rows narrow downward, its fringe worded as any V\'s, and offers no other top any (ticket 1434)', () => {
    const wrapper = mountSetup('arrowheadTop')
    expect(text(wrapper, 'starter-size-label-lowerRows')).toContain('narrowing downward')
    expect(text(wrapper, 'starter-size-label-fringeLength')).toContain('beads, longest strand')
    expect(text(wrapper, 'starter-size-label-fringeStep')).toContain('beads longer toward the middle')
    expect(mountSetup('diamondTop').find('[data-testid="starter-size-value-lowerRows"]').exists()).toBe(false)
  })

  it('says why a Diamond top narrows on a high Drop (ticket 1433)', async () => {
    const wrapper = mountSetup('diamondTop')
    for (let drop = 1; drop < 9; drop += 1) await press(wrapper, 'starter-brick-drop-more')
    expect(text(wrapper, 'starter-width-note')).toBe('Width is now 8: the widest a diamond top goes at this Drop, so that its rows stay whole.')
  })

  it('sets a Looped fringe\'s Loop drop from 0 in place of a Fringe length (ticket 1436)', async () => {
    const wrapper = mountSetup('loopedFringe')
    expect(['topWidth', 'topRows', 'loopDrop'].map((name) => text(wrapper, `starter-size-value-${name}`))).toEqual(['10', '10', '0'])
    expect(text(wrapper, 'starter-size-label-loopDrop')).toContain('beads straight before the curve')
    expect(wrapper.find('[data-testid="starter-size-fringeLength"]').exists()).toBe(false)
  })

  it('links an earring\'s Top rows and Width: + at its point grows the Width, Width keeps a whole point whole (tickets 0814, 1336)', async () => {
    const wrapper = mountSetup('straightFringe')
    expect(wrapper.get('[data-testid="starter-size-increase-topRows"]').attributes('disabled')).toBeUndefined()
    await press(wrapper, 'starter-size-increase-topRows')
    expect([text(wrapper, 'starter-size-value-topWidth'), text(wrapper, 'starter-size-value-topRows')]).toEqual(['8', '8'])
    await press(wrapper, 'starter-size-decrease-topWidth', 3)
    expect([text(wrapper, 'starter-size-value-topWidth'), text(wrapper, 'starter-size-value-topRows')]).toEqual(['5', '5'])
    await press(wrapper, 'starter-size-decrease-topRows')
    await press(wrapper, 'starter-size-increase-topWidth')
    expect([text(wrapper, 'starter-size-value-topWidth'), text(wrapper, 'starter-size-value-topRows')]).toEqual(['6', '4'])
  })

  /** An open Project on Delica 11/0, the Bead the StarterGallery card measures with. */
  const delica = () => createProject({ technique: 'loom', beadId: 'miyuki/delica/11-0', name: 'Open' })

  it('sizes a Ring by Width and Ring size in EU, its US size a hint beside it, with its inside, its width and its rows round', async () => {
    const wrapper = mountSetup('ringChevrons', delica())
    expect(text(wrapper, 'starter-size-value-ringSize')).toBe('54')
    expect(text(wrapper, 'starter-size-label-ringSize')).toContain('≈ US 7')
    expect(text(wrapper, 'starter-estimate')).toBe('ø 17.2 mm inside · 9.1 mm wide')
    expect(text(wrapper, 'starter-count')).toBe('≈ 252 beads · 72 rows round')
    await press(wrapper, 'starter-size-increase-ringSize', 5)
    expect(text(wrapper, 'starter-size-value-ringSize')).toBe('59')
    expect(text(wrapper, 'starter-size-label-ringSize')).toContain('≈ US 9')
  })

  it('sizes a Band by Width and Wrist, with its length less the clasp and its rows', async () => {
    const wrapper = mountSetup('bandPlaid', delica())
    expect(text(wrapper, 'starter-estimate')).toBe('1.4 × 16.0 cm')
    // Counts group their thousands as the app writes numbers.
    expect(text(wrapper, 'starter-count')).toMatch(/^≈ 1\s100 beads · 200 rows · 1\.5 cm left for the clasp$/)
    await press(wrapper, 'starter-size-increase-wrist')
    expect(text(wrapper, 'starter-estimate')).toBe('1.4 × 17.0 cm')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('submit')![0]![0]).toMatchObject({ sizes: { width: 11, wrist: 17 } })
  })

  it('says a Kaleidocycle is one face of four and counts the face and the whole piece (ticket 0876)', async () => {
    const wrapper = mountSetup('kaleidocycle', delica())
    const counts = () => text(wrapper, 'starter-count').replace(/\s/g, ' ')
    // The whole piece as Beads needed counts it (ticket 0877): the triangles, Edge and Hinge Beads, and the 15/0s apart.
    expect(counts()).toContain('one face of 4: 6 of 24 triangles · 810 beads a face · 3 612 for the whole piece · 15/0: 120')
    await press(wrapper, 'starter-size-increase-partSize', 2)
    expect(counts()).toContain('1 188 beads a face · 5 220 for the whole piece · 15/0: 132')
    expect(counts()).toContain('To give another face its own design, make a Frame for it.')
    expect(mountSetup('triangle').find('[data-testid="starter-face-info"]').exists()).toBe(false)
  })

  it('counts a Star front and back in its estimate (ticket 0875)', async () => {
    const wrapper = mountSetup('star', delica())
    const counts = () => text(wrapper, 'starter-count').replace(/\s/g, ' ')
    expect(counts()).toBe('245 beads, front and back')
    await press(wrapper, 'starter-size-decrease-partSize', 2)
    expect(counts()).toBe('85 beads, front and back')
  })
})
