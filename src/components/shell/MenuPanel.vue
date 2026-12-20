<script setup lang="ts">
import { computed } from 'vue'
import type { Handedness, InputMode } from '../../domain/inputMode'
import type { PillPosition } from '../../domain/toolPill'
import { pagesBase } from '../../i18n/addressLocale'
import { useI18n } from '../../i18n/useI18n'
import { controlAction } from '../../composables/shell/controlRegistry'
import { useOpenCount } from '../../composables/shell/useOpenCount'
import { useInstallApp } from '../../composables/shell/useInstallApp'
import { homepageUrl } from '../../homepage/homepageRoute'
import { academyUrl } from '../../academy/academyRoute'
import { usePreviewFeature } from '../../composables/shell/usePreviewFeature'
import { LOCALE_OPTIONS } from '../../domain/locale'
import type { ThemePick } from '../../theme/theme'
import { useThemePick } from '../../theme/useThemePick'
import type { Account } from '../../domain/account'
import AccountSection from './AccountSection.vue'
import PanelItem from './PanelItem.vue'
import PanelPicker from './PanelPicker.vue'
import PanelSection from './PanelSection.vue'
import PanelSwitchRow from './PanelSwitchRow.vue'
import type { IconName } from '../ui/icons'
import { inject } from 'vue'
import { PANEL_CONTEXT } from './panelContext'
import { COFFEE_URL } from '../../data/coffeeLink'
import { PRIVACY_URL } from '../../data/privacyLink'
import { SOURCE_URL } from '../../data/sourceLink'
import { BUILD_MARK, BUILD_VERSION } from '../../data/build'

// The body of Menu (spec 0440, tickets 443, 0553; MenuPanel card): five folding sections, the same rows on every page
// (1113) but the demo's and a page's own row (1201); the Homepage's New Project and Sign in open the editor, no Subpanel.
// A row that leaves the page awaits `leave` first.
const props = withDefaults(
  defineProps<{
    /** The page the panel is opened on. */
    page?: 'editor' | 'homepage' | 'convert-image' | 'library' | 'academy'
    /** Leaves the current page: true once it has gone (or had nothing to ask), false when the person stayed. */
    leave?: () => Promise<boolean>
    /** How many Projects the library holds, sealed ones too (ticket 0716). */
    projectCount?: number
    /** The Projects couldn't be opened, so none is counted: Saved Projects is still there, to say so (spec 1018). */
    countUnknown?: boolean
    toolsPosition?: PillPosition
    inputMode?: InputMode
    handedness?: Handedness
    /** Input shows only once a pen has been seen (ticket 326), and is absent, not disabled, before. */
    penSeen?: boolean
    /** The Homepage's demo editor (ticket 0797): only the Projects and Keyboard shortcuts, so nothing in the demo
     * changes the app; its New Project empties the demo, with no form. */
    demo?: boolean
    /** An Academy demo's New Project opens its form here, as the editor's does (ticket 1418). */
    formInDemo?: boolean
    /** The signed-in account (ticket 0078); none for a Guest. */
    account?: Account
    /** A press on Sign in: whether its Subpanel may open, false once a toast said signing in can't be done now. */
    mayOpenSignIn?: () => Promise<boolean>
    /** Signing in worked but who is signed in is not known yet (ticket 1231). */
    accountUnloaded?: boolean
  }>(),
  {
    page: 'editor',
    demo: false,
    leave: () => Promise.resolve(true),
    projectCount: 0,
    toolsPosition: 'left',
    inputMode: 'mouse',
    handedness: 'right',
    penSeen: false,
    account: undefined,
    mayOpenSignIn: () => Promise.resolve(true),
  },
)
/** On the Homepage and the Academy New Project and Sign in open the editor (tickets 1113, 1392): the page goes, with
 * no Subpanel pushed here. */
const awayFromEditor = computed(() => props.page === 'homepage' || props.page === 'academy')
/** Whether New Project opens its form here: not in the demo, which it empties, nor on a page that leaves for it. */
const formHere = computed(() => (!props.demo || props.formInDemo) && !awayFromEditor.value)
/** Whether Saved Projects is the panel's own Subpanel: on the Homepage and in the demo; the Academy leaves for the
 * editor's (ticket 1392), which is an App page. */
const libraryHere = computed(() => props.demo || props.page === 'homepage')
const emit = defineEmits<{
  'saved-projects': []
  'new-project': []
  /** The Editor row on the Homepage: the page opens the editor itself, in its language, as its other ways in do. */
  'open-editor': []
  'update:toolsPosition': [position: PillPosition]
  'update:inputMode': [mode: InputMode]
  'update:handedness': [hand: Handedness]
  /** The Keyboard shortcuts Subpanel is about to be pushed (ticket 1159). */
  shortcuts: []
  /** Opens the Feedback sheet with its Report kind (ticket 0700). */
  feedback: [kind: 'general' | 'translation']
  /** The Sign in Subpanel is about to be pushed, and Sign out (ticket 0078). */
  'sign-in': []
  'sign-out': []
  'delete-account': []
  /** The Install app Subpanel is about to be pushed, with the steps of this browser (ticket 1385). */
  'install-steps': [way: 'ios' | 'mac']
}>()

const { t, locale, setLocale } = useI18n()
const { pick, setPick } = useThemePick()
const openCount = useOpenCount()
const install = useInstallApp()
const context = inject(PANEL_CONTEXT)

/** Under the address's language folder when it names one (ticket 1053), which the language switch changes. */
const homepageHref = computed(() => homepageUrl(pagesBase()))
/** The Academy's index, in the page's language (ticket 1393); its row is there only where the preview toggle is on
 * (ticket 1392), and never in the demo or on the Academy itself. */
const academyHref = computed(() => academyUrl(pagesBase()))
const academyOn = usePreviewFeature('academy')
const academyRow = computed(() => !props.demo && props.page !== 'academy' && academyOn)

const actions = {
  newProject: controlAction('new-project'),
  savedProjects: controlAction('saved-projects'),
  shortcuts: controlAction('shortcuts-help'),
}

/** Install app (ticket 1385): the browser's own dialog where it can be asked, else the steps in a Subpanel. */
function installApp() {
  const way = install.way.value
  if (way === 'prompt') return install.prompt()
  if (way === 'none') return
  emit('install-steps', way)
  context?.openSub()
}

/** New Project leaves the page, so it opens its form once the page has let go. The demo's empties the demo and the
 * Homepage's opens the editor on the form, at once, as the panel goes. */
async function openNewProject() {
  if (!(await props.leave())) return
  emit('new-project')
  context?.openSub()
}

/** Projects library: in the editor it is an App page, which closes this panel; on the Homepage and in the demo it is
 * the panel's own subpanel (ticket 1314). */
function openSavedProjects() {
  emit('saved-projects')
  if (libraryHere.value) context?.openSub()
}

/** The Homepage is another document: a link that leaves a page with something to lose waits for the page's answer. */
async function openHomepage(event: MouseEvent) {
  if (props.page === 'editor') return
  await leaveTo(event, homepageHref.value)
}
/** The Academy is another document too, opened in the same tab; as with the Homepage, the editor follows the link. */
async function openAcademy(event: MouseEvent) {
  if (props.page === 'editor') return
  await leaveTo(event, academyHref.value)
}
async function leaveTo(event: MouseEvent, href: string) {
  event.preventDefault()
  if (await props.leave()) location.assign(href)
}

/** The Editor row opens the editor from the Homepage (the page does it, with its box handoff) and from Convert image
 * (the page lets go, back to the editor in this document), then the panel goes. */
async function openEditor() {
  if (awayFromEditor.value) return emit('open-editor')
  if (await props.leave()) context?.close()
}

const themeOptions = computed<{ value: ThemePick; icon: IconName; label: string }[]>(() => [
  { value: 'device', icon: 'device', label: t.value.theme.matchDevice },
  { value: 'light', icon: 'sun', label: t.value.panels.menu.themeLight },
  { value: 'dark', icon: 'moon', label: t.value.panels.menu.themeDark },
  { value: 'contrast', icon: 'contrast', label: t.value.theme.contrast },
])
const positionOptions = computed(() => [
  { value: 'left' as const, icon: 'position-left' as const, label: t.value.toolPill.left },
  { value: 'top' as const, icon: 'position-top' as const, label: t.value.toolPill.top },
  { value: 'right' as const, icon: 'position-right' as const, label: t.value.toolPill.right },
  { value: 'bottom' as const, icon: 'position-bottom' as const, label: t.value.toolPill.bottom },
])
const handOptions = computed(() => [
  { value: 'right' as const, label: t.value.panels.menu.right },
  { value: 'left' as const, label: t.value.panels.menu.left },
])
const inputOptions = computed(() => [
  { value: 'pen' as const, label: t.value.panels.menu.pen, icon: 'pen-mode' as const },
  { value: 'mouse' as const, label: t.value.panels.menu.mouse, icon: 'pen-mode-off' as const },
])
</script>

<template>
  <div class="menu-panel" data-testid="menu-panel">
    <!-- Account (ticket 0078): the demo and the demo tour have none. -->
    <AccountSection v-if="!demo" :account="account" :unloaded="accountUnloaded" :leave="leave" :may-open-sign-in="mayOpenSignIn" :sign-in-here="!awayFromEditor" @sign-in="emit('sign-in')" @sign-out="emit('sign-out')" @delete-account="emit('delete-account')" />
    <PanelSection id="menu:projects" :label="t.panels.menu.projects">
      <!-- New Project opens in this panel (spec 0478): the shell swaps to the subpanel the app shell fills. -->
      <PanelItem icon="plus" accent :sub="formHere" :stays="formHere" data-testid="menu-new-project" :name="actions.newProject.name(t)" :body="t.tooltips.newProject" @select="formHere ? openNewProject() : emit('new-project')">{{ actions.newProject.name(t) }}</PanelItem>
      <PanelItem icon="library" :value="countUnknown ? undefined : String(projectCount)" :sub="libraryHere" :stays="libraryHere" data-testid="menu-saved-projects" :name="actions.savedProjects.name(t)" :body="t.panels.menu.tooltipProjectsLibrary" @select="openSavedProjects">
        {{ actions.savedProjects.name(t) }}
      </PanelItem>
    </PanelSection>

    <PanelSection v-if="!demo" id="menu:preferences" :label="t.panels.menu.preferences">
      <PanelPicker
        :model-value="locale"
        :label="t.languageSwitcher.ariaLabel"
        icon="globe"
        :options="LOCALE_OPTIONS"
        data-testid="menu-language"
        @update:model-value="setLocale"
      />
      <PanelPicker
        :model-value="pick"
        :label="t.theme.groupLabel"
        icon="sun"
        :options="themeOptions"
        data-testid="theme-picker"
        @update:model-value="setPick"
      />
      <PanelPicker
        :model-value="toolsPosition"
        :label="t.toolPill.position"
        icon="grid"
        :options="positionOptions"
        data-testid="menu-tools-position"
        :body="t.panels.menu.tooltipToolsPosition"
        @update:model-value="emit('update:toolsPosition', $event)"
      />
      <PanelPicker
        v-if="penSeen"
        :model-value="inputMode"
        :label="t.panels.menu.input"
        icon="pen-mode"
        :options="inputOptions"
        data-testid="menu-input-mode"
        @update:model-value="emit('update:inputMode', $event)"
      />
      <PanelPicker
        v-if="penSeen"
        :model-value="handedness"
        :label="t.panels.menu.writingHand"
        icon="pen-mode"
        :options="handOptions"
        data-testid="menu-handedness"
        @update:model-value="emit('update:handedness', $event)"
      />
    </PanelSection>

    <PanelSection id="menu:help" :label="t.panels.menu.help">
      <!-- Install app (ticket 1385) is there only where this browser has a way to; its row stays for the Subpanel. -->
      <PanelItem v-if="!demo && install.way.value !== 'none'" icon="install" :sub="install.way.value !== 'prompt'" :stays="install.way.value !== 'prompt'" data-testid="menu-item-install" @select="installApp">{{ t.panels.install.title }}</PanelItem>
      <PanelItem v-if="academyRow" icon="academy" :href="academyHref" data-testid="menu-item-academy" @click="openAcademy">{{ t.academy.title }}</PanelItem>
      <!-- Keyboard shortcuts is Menu's Subpanel (ticket 1159, ShortcutsHelp card), wider than Menu. -->
      <PanelItem icon="keyboard" sub stays data-testid="menu-item-shortcuts" @select="emit('shortcuts'); context?.openSub()">{{ t.shortcutsHelp.title }}</PanelItem>
      <PanelItem v-if="!demo" icon="message" data-testid="menu-item-feedback" @select="emit('feedback', 'general')">{{ t.panels.menu.sendFeedback }}</PanelItem>
      <!-- Page rows (ticket 1201): Homepage, then Editor; each is left out on its own page. -->
      <PanelItem v-if="!demo && page !== 'homepage'" icon="bead" :href="homepageHref" data-testid="menu-item-homepage" :name="t.header.homepageItem" :body="t.panels.menu.tooltipHomepage" @click="openHomepage">{{ t.header.homepageItem }}</PanelItem>
      <PanelItem v-if="!demo && page !== 'editor'" icon="pencil" data-testid="menu-item-editor" :name="t.header.editorItem" :body="t.panels.menu.tooltipEditor" @select="openEditor">{{ t.header.editorItem }}</PanelItem>
    </PanelSection>

    <PanelSection v-if="!demo" id="menu:about" :label="t.panels.menu.about">
      <!-- The repository is public under AGPL-3.0 (ADR 0031, ticket 269); this link is what the license's network clause requires a hosted copy to offer. -->
      <PanelItem icon="code" :href="SOURCE_URL" external data-testid="menu-item-source" :name="t.header.sourceItem" :body="t.panels.menu.tooltipSource">{{ t.header.sourceItem }}</PanelItem>
      <PanelItem icon="eye-off" :href="PRIVACY_URL" external data-testid="menu-item-privacy">{{ t.account.privacy }}</PanelItem>
      <!-- The day's count of app opens (ticket 1209), under the policy that says what it sends; off for good with Global Privacy Control. -->
      <PanelSwitchRow
        icon="cloud"
        :model-value="openCount.on.value"
        :disabled="openCount.blocked"
        :label="t.panels.menu.countOpens"
        :info-label="t.panels.menu.countOpensInfo"
        :body="openCount.blocked ? t.panels.menu.countOpensBlocked : t.panels.menu.countOpensBody"
        testid="menu-count-opens"
        @update:model-value="openCount.setOn"
      />
      <PanelItem v-if="COFFEE_URL" icon="coffee" accent-icon :href="COFFEE_URL" external data-testid="menu-item-coffee" :name="t.panels.menu.coffee" :body="t.panels.menu.tooltipCoffee">{{ t.panels.menu.coffee }}</PanelItem>
      <div class="menu-panel__version" data-testid="menu-version">
        <span>{{ t.panels.menu.version }}</span>
        <span class="menu-panel__number">{{ BUILD_VERSION }} <span class="menu-panel__build">· {{ BUILD_MARK }}</span></span>
      </div>
    </PanelSection>
  </div>
</template>

<style scoped>
.menu-panel__version {
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-sizing: border-box;
  min-height: var(--panel-item-height);
  padding: 0 var(--space-10) 0 calc(var(--space-10) + 16px + var(--space-8));
  font: var(--type-control);
  color: var(--muted);
}

.menu-panel__number {
  font: var(--type-meta);
  font-variant-numeric: tabular-nums;
}

/* The build mark after the Version, a step quieter (ticket 1045). */
.menu-panel__build {
  color: var(--subtle);
}
</style>
