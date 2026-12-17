import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { provide, defineComponent, h } from 'vue'
import MenuPanel from './MenuPanel.vue'
import { PANEL_CONTEXT } from './panelContext'
import { en } from '../../i18n/en'
import { academyUrl } from '../../academy/academyRoute'
import { LOCALE_NAMES } from '../../domain/locale'
import { COFFEE_URL } from '../../data/coffeeLink'
import { choosePanelOption, panelOptionShown } from '../../testUtils/choosePanelOption'

beforeEach(() => {
  document.documentElement.removeAttribute('data-theme')
  localStorage.clear()
  localStorage.setItem('openbeads:locale', 'en')
})

const base = { projectCount: 1, toolsPosition: 'bottom' as const, inputMode: 'pen' as const, handedness: 'right' as const, penSeen: false }

/** The panel inside a shell's context. */
function mountIn(props: Record<string, unknown> = {}, openSub = () => {}) {
  const Host = defineComponent({
    setup() {
      provide(PANEL_CONTEXT, { close: () => {}, openSub })
      return () => h(MenuPanel, { ...base, ...props })
    },
  })
  return mount(Host)
}
describe('MenuPanel (ticket 443)', () => {
  it('has Account, Projects, Preferences, Help and About in that order, each a named group', () => {
    const wrapper = mountIn()
    const groups = wrapper.findAll('[role="group"]').filter((group) => group.find('h3').exists())
    expect(groups.map((group) => group.get('h3').text())).toEqual([en.account.section, en.panels.menu.projects, en.panels.menu.preferences, en.panels.menu.help, en.panels.menu.about])
  })

  it('lists New Project and the Projects library with its count, New Project opening a subpanel and the library a page', () => {
    const wrapper = mountIn()
    const projects = wrapper.findAll('[data-testid="menu-panel"] section')[1]!
    const rows = projects.findAll('.panel-item').map((row) => row.text())
    expect(rows).toEqual([en.projects.newProjectButton, `${en.projects.heading}1`])
    expect(projects.findAll('.panel-item__mark--sub')).toHaveLength(1)
    // Its own library icon (ticket 188), not the Save Project icon it used to reuse.
    expect(wrapper.get('[data-testid="menu-saved-projects"] svg').attributes('data-icon')).toBe('library')
  })

  it('shows the Input row only once a pen has been seen', () => {
    expect(mountIn().find('[data-testid="menu-input-mode"]').exists()).toBe(false)
    const pen = mountIn({ penSeen: true })
    expect(pen.find('[data-testid="menu-input-mode"]').exists()).toBe(true)
    expect(panelOptionShown(pen, 'menu-input-mode')).toBe(en.panels.menu.pen)
  })

  it('shows Writing hand only once a pen has been seen, and asks for the other hand', async () => {
    expect(mountIn().find('[data-testid="menu-handedness"]').exists()).toBe(false)
    const pen = mountIn({ penSeen: true })
    expect(pen.get('[data-testid="menu-handedness"]').text()).toContain(en.panels.menu.writingHand)
    expect(panelOptionShown(pen, 'menu-handedness')).toBe(en.panels.menu.right)
    await choosePanelOption(pen, 'menu-handedness', 'left')
    expect(pen.findComponent(MenuPanel).emitted('update:handedness')).toEqual([['left']])
  })

  it('has Source code opening a new tab, and the Version and build mark as text (ticket 1045)', () => {
    const wrapper = mountIn()
    expect(wrapper.get('[data-testid="menu-item-source"]').attributes('href')).toContain('github.com')
    expect(wrapper.get('[data-testid="menu-item-source"]').attributes('target')).toBe('_blank')
    const version = wrapper.get('[data-testid="menu-version"]')
    expect(version.text()).toContain(en.panels.menu.version)
    expect(version.get('.menu-panel__number').text()).toMatch(/^\d+\.\d+\.\d+ · ([0-9a-f]{7}|dev)$/)
    expect(version.text()).not.toContain('0.0.0')
  })

  it('has the theme and Language as pickers; Language is the strip\'s picker again, in its own place here', async () => {
    const wrapper = mountIn()
    expect(panelOptionShown(wrapper, 'theme-picker')).toBe(en.theme.matchDevice)
    expect(panelOptionShown(wrapper, 'menu-language')).toBe('English')
    await choosePanelOption(wrapper, 'menu-language', 'pl')
    expect(panelOptionShown(wrapper, 'menu-language')).toBe(LOCALE_NAMES.pl)
  })

  // How a theme is stored, Match device as none, is devicePreferences'.
  it('applies a theme at once and remembers it on this device', async () => {
    const wrapper = mountIn()
    await choosePanelOption(wrapper, 'theme-picker', 'dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('openbeads:theme')).toBe('dark')
  })

  it('has a Buy me a coffee row opening the Coffee link in a new tab', () => {
    const row = mountIn().get('[data-testid="menu-item-coffee"]')
    expect(row.attributes('href')).toBe(COFFEE_URL)
    expect(row.attributes('target')).toBe('_blank')
    expect(row.attributes('rel')).toBe('noopener')
  })

  it('emits its choices', async () => {
    const openSub = vi.fn()
    const wrapper = mountIn({}, openSub)
    const panel = wrapper.getComponent(MenuPanel)
    await wrapper.get('[data-testid="menu-new-project"]').trigger('click')
    await wrapper.get('[data-testid="menu-saved-projects"]').trigger('click')
    await choosePanelOption(wrapper, 'menu-tools-position', 'left')
    expect(['new-project', 'saved-projects'].map((name) => panel.emitted(name)?.length)).toEqual([1, 1])
    // New Project opens a subpanel; the Projects library is an App page, which asks for none (ticket 1314).
    expect(openSub).toHaveBeenCalledTimes(1)
    expect(panel.emitted('update:toolsPosition')).toEqual([['left']])
  })

  it('pushes Keyboard shortcuts as a Subpanel from Help, its row marked › (ticket 1159)', async () => {
    const openSub = vi.fn()
    const wrapper = mountIn({}, openSub)
    const row = wrapper.get('[data-testid="menu-item-shortcuts"]')
    expect(row.find('.panel-item__mark--sub').exists()).toBe(true)
    await row.trigger('click')
    expect(wrapper.getComponent(MenuPanel).emitted('shortcuts')).toHaveLength(1)
    expect(openSub).toHaveBeenCalledTimes(1)
  })

  it('opens the Feedback sheet from Help’s Send feedback, after Keyboard shortcuts (tickets 0700, 1144)', async () => {
    const wrapper = mountIn()
    const panel = wrapper.getComponent(MenuPanel)
    const group = (label: string) => wrapper.findAll('[role="group"]').find((each) => each.find('h3').text() === label)!
    const rows = group(en.panels.menu.help).findAll('.panel-item').map((row) => row.attributes('data-testid'))
    expect(rows.slice(1, 3)).toEqual(['menu-item-shortcuts', 'menu-item-feedback'])
    expect(wrapper.find('[data-testid="menu-report-translation"]').exists()).toBe(false)
    const feedback = wrapper.get('[data-testid="menu-item-feedback"]')
    expect(feedback.text()).toBe(en.panels.menu.sendFeedback)
    expect(feedback.find('svg[data-icon="message"]').exists()).toBe(true)
    await feedback.trigger('click')
    expect(panel.emitted('feedback')).toEqual([['general']])
  })

  // Folding and remembering is PanelSection's; the Menu names each section for it.
  it('folds a section shut, remembered under the Menu\'s own name for it', async () => {
    const wrapper = mountIn()
    await wrapper.findAll('[aria-expanded]')[1]!.trigger('click')
    expect(localStorage.getItem('openbeads:panel-sections-closed')).toBe('menu:projects')
  })
})

describe('MenuPanel on every page (tickets 540, 1113)', () => {
  /** Every row's and section's test id, in order, with the pen seen and a signed-in account. */
  const rowsOn = (props: Record<string, unknown>) =>
    mountIn({ penSeen: true, account: { email: 'ann@example.com', plan: 'free' }, ...props })
      .findAll('[data-testid^="menu-"], [data-testid="theme-picker"]')
      .map((row) => row.attributes('data-testid'))

  it('leaves a page\'s own row out on that page, and keeps every other row in the same place (ticket 1201)', () => {
    const editor = rowsOn({})
    expect(editor).toEqual(expect.arrayContaining(['menu-account', 'menu-new-project', 'menu-saved-projects', 'menu-tools-position', 'menu-input-mode', 'menu-handedness', 'menu-item-academy', 'menu-item-shortcuts', 'menu-item-feedback', 'menu-item-homepage']))
    expect(editor).not.toContain('menu-item-editor')
    const withEditor = editor.flatMap((id) => (id === 'menu-item-homepage' ? [id, 'menu-item-editor'] : [id]))
    expect(rowsOn({ page: 'homepage' })).toEqual(withEditor.filter((id) => id !== 'menu-item-homepage'))
    expect(rowsOn({ page: 'convert-image' })).toEqual(withEditor)
    // The Academy has both page rows and no Academy row of its own (tickets 1392, 1393).
    expect(rowsOn({ page: 'academy' })).toEqual(withEditor.filter((id) => id !== 'menu-item-academy'))
  })

  it('starts Help with Academy, above Keyboard shortcuts, where the preview toggle is on (ticket 1393)', () => {
    const wrapper = mountIn()
    const academy = wrapper.get('[data-testid="menu-item-academy"]')
    expect(academy.text()).toBe(en.academy.title)
    expect(academy.attributes('href')).toBe(academyUrl(import.meta.env.BASE_URL))
    const order = [...wrapper.element.querySelectorAll('[data-testid="menu-item-academy"], [data-testid="menu-item-shortcuts"]')].map((row) => row.getAttribute('data-testid'))
    expect(order).toEqual(['menu-item-academy', 'menu-item-shortcuts'])
  })

  it('has no Academy row where the toggle is off, nor in the demo (ticket 1393)', () => {
    vi.stubGlobal('location', { ...window.location, hostname: 'openbeads.com', search: '' })
    try {
      expect(mountIn().find('[data-testid="menu-item-academy"]').exists()).toBe(false)
      expect(mountIn({ page: 'homepage' }).find('[data-testid="menu-item-academy"]').exists()).toBe(false)
    } finally {
      vi.unstubAllGlobals()
    }
    expect(mountIn({ demo: true }).find('[data-testid="menu-item-academy"]').exists()).toBe(false)
  })

  it('puts Homepage then Editor in Help, with no current-page mark anywhere', () => {
    const convert = mountIn({ page: 'convert-image' })
    const help = convert.findAll('[data-testid="menu-item-homepage"], [data-testid="menu-item-editor"]').map((row) => row.attributes('data-testid'))
    expect(help).toEqual(['menu-item-homepage', 'menu-item-editor'])
    for (const page of ['editor', 'homepage', 'convert-image'] as const) expect(mountIn({ page }).find('[aria-current]').exists()).toBe(false)
    expect(mountIn().get('[data-testid="menu-item-homepage"]').attributes('href')).toBe(import.meta.env.BASE_URL)
  })

  it('opens the editor from the Homepage by asking the page, and from Convert image by letting the page go', async () => {
    const home = mountIn({ page: 'homepage' })
    await home.get('[data-testid="menu-item-editor"]').trigger('click')
    expect(home.findComponent(MenuPanel).emitted('open-editor')).toHaveLength(1)

    const leave = vi.fn(async () => true)
    const convert = mountIn({ page: 'convert-image', leave })
    await convert.get('[data-testid="menu-item-editor"]').trigger('click')
    expect(leave).toHaveBeenCalledOnce()
    expect(convert.findComponent(MenuPanel).emitted('open-editor')).toBeUndefined()
  })

  it('holds Saved Projects with its count, opening its subpanel, also while the library is empty (ticket 0716)', () => {
    const openSub = vi.fn()
    const wrapper = mountIn({ page: 'homepage', projectCount: 3 }, openSub)
    const row = wrapper.get('[data-testid="menu-saved-projects"]')
    expect(row.text()).toContain('3')
    row.trigger('click')
    expect(wrapper.getComponent(MenuPanel).emitted('saved-projects')).toHaveLength(1)
    expect(openSub).toHaveBeenCalledOnce()

    expect(mountIn({ page: 'homepage', projectCount: 0 }).get('[data-testid="menu-saved-projects"]').text()).toContain('0')
  })

  it('asks for New Project and Sign in on the Homepage with no Subpanel of its own: the editor opens on them', async () => {
    const openSub = vi.fn()
    const wrapper = mountIn({ page: 'homepage' }, openSub)
    const newProject = wrapper.get('[data-testid="menu-new-project"]')
    expect(newProject.find('.panel-item__mark--sub').exists()).toBe(false)
    await newProject.trigger('click')
    await wrapper.get('[data-testid="menu-sign-in"]').trigger('click')
    await flushPromises()

    const panel = wrapper.getComponent(MenuPanel)
    expect(panel.emitted('new-project')).toHaveLength(1)
    expect(panel.emitted('sign-in')).toHaveLength(1)
    expect(openSub).not.toHaveBeenCalled()
  })
})

describe('MenuPanel leaving (ticket 0756)', () => {
  it('awaits the page’s leave before New Project opens its form, and stays when the person stays', async () => {
    let answer = false
    const openSub = vi.fn()
    const leave = vi.fn(async () => answer)
    const wrapper = mountIn({ page: 'convert-image', leave }, openSub)

    await wrapper.get('[data-testid="menu-new-project"]').trigger('click')
    await Promise.resolve()
    expect(leave).toHaveBeenCalledOnce()
    expect(openSub).not.toHaveBeenCalled()
    expect(wrapper.findComponent(MenuPanel).emitted('new-project')).toBeUndefined()

    answer = true
    await wrapper.get('[data-testid="menu-new-project"]').trigger('click')
    await vi.waitFor(() => expect(openSub).toHaveBeenCalledOnce())
    expect(wrapper.findComponent(MenuPanel).emitted('new-project')).toHaveLength(1)
  })

  it('holds back a click on the Homepage item until the page lets go, and follows the link as usual on the editor', async () => {
    const leave = vi.fn(async () => false)
    const wrapper = mountIn({ page: 'convert-image', leave })
    const click = new MouseEvent('click', { bubbles: true, cancelable: true })
    wrapper.get('[data-testid="menu-item-homepage"]').element.dispatchEvent(click)
    expect(click.defaultPrevented).toBe(true)
    await Promise.resolve()
    expect(leave).toHaveBeenCalledOnce()

    const editor = mountIn({ leave })
    const plain = new MouseEvent('click', { bubbles: true, cancelable: true })
    editor.get('[data-testid="menu-item-homepage"]').element.addEventListener('click', (event) => event.preventDefault(), { once: true })
    editor.get('[data-testid="menu-item-homepage"]').element.dispatchEvent(plain)
    expect(leave).toHaveBeenCalledOnce()
  })
})

describe('MenuPanel Account section (ticket 0078)', () => {
  it('offers a Guest Sign in, first in the Menu, and passes on that its Subpanel opens', async () => {
    const openSub = vi.fn()
    const wrapper = mountIn({}, openSub)
    expect(wrapper.get('[data-testid="menu-panel"] .panel-item').attributes('data-testid')).toBe('menu-sign-in')
    await wrapper.get('[data-testid="menu-sign-in"]').trigger('click')
    await flushPromises()
    expect(wrapper.getComponent(MenuPanel).emitted('sign-in')).toHaveLength(1)
    expect(openSub).toHaveBeenCalledWith(en.account.signIn, { opener: 'menu-sign-in' })
  })

  it('opens nothing when it is told signing in can’t be done now', async () => {
    const openSub = vi.fn()
    const wrapper = mountIn({ mayOpenSignIn: async () => false }, openSub)
    await wrapper.get('[data-testid="menu-sign-in"]').trigger('click')
    await flushPromises()
    expect(wrapper.getComponent(MenuPanel).emitted('sign-in')).toBeUndefined()
    expect(openSub).not.toHaveBeenCalled()
  })

  it('shows the signed-in account and passes on Sign out', async () => {
    const wrapper = mountIn({ account: { email: 'ann@example.com', plan: 'free' } })
    expect(wrapper.get('[data-testid="menu-account-email"]').text()).toBe('ann@example.com')
    await wrapper.get('[data-testid="menu-sign-out"]').trigger('click')
    expect(wrapper.getComponent(MenuPanel).emitted('sign-out')).toHaveLength(1)
  })

  it('is absent in the Homepage\'s demo editor, where the demo tour runs', () => {
    for (const away of [{ demo: true }, { demo: true, account: { email: 'ann@example.com', plan: 'free' } }]) {
      const wrapper = mountIn(away)
      expect(wrapper.find('[data-testid="menu-sign-in"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="menu-account"]').exists()).toBe(false)
      expect(wrapper.text()).not.toContain(en.account.section)
    }
  })
})

describe("MenuPanel in What's inside's demo editor (ticket 0797)", () => {
  it('holds only the Projects section and Help\'s Keyboard shortcuts, so nothing in the demo changes the app', () => {
    const wrapper = mountIn({ demo: true, projectCount: 3 })
    const groups = wrapper.findAll('[role="group"]').filter((group) => group.find('h3').exists())
    expect(groups.map((group) => group.get('h3').text())).toEqual([en.panels.menu.projects, en.panels.menu.help])
    expect(wrapper.findAll('[data-testid^="menu-"]').map((row) => row.attributes('data-testid'))).toEqual(
      expect.arrayContaining(['menu-new-project', 'menu-saved-projects', 'menu-item-shortcuts']),
    )
    for (const gone of ['theme-picker', 'menu-item-feedback', 'menu-item-homepage', 'menu-item-source']) {
      expect(wrapper.find(`[data-testid="${gone}"]`).exists()).toBe(false)
    }
  })

  it('empties the demo from New Project, with no form to open', async () => {
    const openSub = vi.fn()
    const wrapper = mountIn({ demo: true }, openSub)
    await wrapper.get('[data-testid="menu-new-project"]').trigger('click')
    expect(wrapper.findComponent(MenuPanel).emitted('new-project')).toHaveLength(1)
    expect(openSub).not.toHaveBeenCalled()
    expect(wrapper.get('[data-testid="menu-new-project"]').find('.panel-item__mark--sub').exists()).toBe(false)
  })
})

describe("MenuPanel's count of app opens (ticket 1209)", () => {
  const privacyControl = (sent: boolean) =>
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: sent, configurable: true })

  beforeEach(() => privacyControl(false))
  afterAll(() => Reflect.deleteProperty(navigator, 'globalPrivacyControl'))

  it('is on by default under the privacy policy, and off removes the day kept for it', async () => {
    localStorage.setItem('openbeads:opened-day', '2026-11-20')
    const wrapper = mountIn()
    const row = wrapper.get('[data-testid="menu-count-opens"]').element.closest('.panel-switch-row')
    const privacy = wrapper.get('[data-testid="menu-item-privacy"]').element
    expect(privacy.compareDocumentPosition(row!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const control = wrapper.get('[data-testid="menu-count-opens"]')
    expect(control.attributes('aria-checked')).toBe('true')
    await control.trigger('click')
    expect(control.attributes('aria-checked')).toBe('false')
    // What off removes is switchOpenCount's, asserted in its own test; here only that the switch reaches it.
    expect(localStorage.getItem('openbeads:opened-day')).toBeNull()
    expect(wrapper.find('[data-testid="menu-count-opens-info"]').exists()).toBe(true)
  })

  it('shows off and can\'t be turned on when the browser sends Global Privacy Control', async () => {
    privacyControl(true)
    const wrapper = mountIn()
    const control = wrapper.get('[data-testid="menu-count-opens"]')
    expect(control.attributes('aria-checked')).toBe('false')
    expect(control.attributes('aria-disabled')).toBe('true')
    await control.trigger('click')
    expect(control.attributes('aria-checked')).toBe('false')
    expect(localStorage.getItem('openbeads:count-opens')).toBeNull()
  })
})
