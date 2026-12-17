<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { MAX_ZOOM_PERCENT, MIN_ZOOM_PERCENT } from '../../domain/grid'
import { controlAction, controlDeps } from '../../composables/shell/controlRegistry'
import { useRovingFocus } from '../../composables/ui/useRovingFocus'
import { useScrollCut } from '../../composables/ui/useScrollCut'
import { useStripFit } from '../../composables/ui/useStripFit'
import type { Project } from '../../domain/project'
import { fillBlanks } from '../../domain/fillBlanks'
import { orientationOf, projectNameOf } from '../../domain/layerRecord'
import { shownTurnTowards } from '../../domain/canvasOrientation'
import { pagesBase } from '../../i18n/addressLocale'
import { useI18n } from '../../i18n/useI18n'
import { COFFEE_URL } from '../../data/coffeeLink'
import { homepageUrl } from '../../homepage/homepageRoute'
import RollingSlogan from '../../homepage/RollingSlogan.vue'
import AppButton from '../ui/AppButton.vue'
import AppLogo from '../ui/AppLogo.vue'
import AppIcon from '../ui/AppIcon.vue'
import IconButton from '../ui/IconButton.vue'
import FileButton from '../ui/form/FileButton.vue'
import PanelPicker from '../shell/PanelPicker.vue'
import { LOCALE_OPTIONS } from '../../domain/locale'
import { rotateCanvasIcon } from './rotateCanvasIcon'
import { imageInputAccept } from '../../domain/imageConversion'
import type { OpenPanel } from '../../composables/shell/openPanel'

// The canvas box's header strip on every App page (tickets 143, 540, 0756, ADRs 0046, 0073, 0085; CanvasStrip card): Menu ·
// Project (Close on Convert image and the library) | Brand | Undo · Redo | tools · zoom · Language | Export, the ends never scrolled away
// (tickets 543, 0652, 0843); short of room the editor's gives up words, then lines up from the left (ticket 1274).
const props = defineProps<{
  /** Which page the strip is on: the editor's and the Academy's Brand opens the Homepage, the Homepage's is the
   * current page, and Convert image's is plain, so leaving never happens by a link that asks nothing. */
  page?: 'editor' | 'homepage' | 'convert-image' | 'library' | 'academy'
  project?: Project
  /** The open sheet, so Menu and Project show lit while theirs is open. */
  openPanel?: OpenPanel | null
  rulers?: boolean
  /** A Frame expanded: Rotate canvas is away, a turn means nothing there (ticket 1169). */
  frameExpanded?: boolean
  /** The reference image (ticket 0790): none yet, or shown or hidden; left out off the editor. */
  referenceImage?: 'none' | 'shown' | 'hidden'
  /** The save reminder waits in the Project panel (ticket 1192): an accent dot on the Project button. */
  saveNote?: boolean
  canUndo?: boolean
  canRedo?: boolean
  zoomPercent?: number
  /** The zoom range the buttons stop at, when it isn't the Project canvas's (the Homepage has its own). */
  zoomMinPercent?: number
  zoomMaxPercent?: number
  /** The Homepage's demo editor (ticket 0797): Menu and Project; Reference image, Undo and Redo, and the Brand,
   * which links nowhere. */
  demo?: boolean
  /** The Homepage's Welcome section has the way in itself (ticket 0830): the strip's is away, its place kept. */
  wayInAway?: boolean
  /** The demo beside What's inside's list (ticket 0830): the word its button reads, Expand or Collapse; none without. */
  expand?: 'expand' | 'collapse'
}>()
const emit = defineEmits<{
  'select-panel': [sheet: 'menu' | 'project' | 'export']
  /** Expand or Collapse: the demo asks for the section's whole width, or gives it back. */
  'toggle-expand': []
  /** Close (×) on Convert image and the Projects library: the page's way out, which asks first once a picture is set. */
  close: []
  'rotate-canvas': []
  'toggle-rulers': []
  /** The Reference image button with a picture: show or hide it. */
  'toggle-reference-image': []
  /** The Reference image button with none: the file picked in the picker it opened. */
  'pick-reference-image': [file: File]
  'open-shelf': []
  undo: []
  redo: []
  'zoom-in': []
  'zoom-out': []
  reset: []
  /** Report a translation problem, at the bottom of the Language list. */
  'report-translation': []
}>()

const { t, locale, setLocale } = useI18n()

/** Every button is a registry action, so its name, Tooltip, key and disabled reason come from there (ADR 0035). */
const actions = {
  menu: controlAction('strip-menu'),
  close: controlAction('close'),
  coffee: controlAction('strip-coffee'),
  project: controlAction('strip-project'),
  export: controlAction('strip-export'),
  rotateCanvas: controlAction('rotate-canvas'),
  rulers: controlAction('rulers'),
  referenceImage: controlAction('reference-image'),
  shelf: controlAction('shelf'),
  undo: controlAction('undo'),
  redo: controlAction('redo'),
  zoomOut: controlAction('zoom-out'),
  zoomIn: controlAction('zoom-in'),
  zoomFit: controlAction('zoom-fit'),
}
/** The Project button shows the open Project's name (ticket 0858), and is named and Tooltipped "Project: {name}" whole. */
const projectName = computed(() => (props.project ? projectNameOf(props.project) : ''))
const projectNamed = computed(() => fillBlanks(t.value.header.projectButtonNamed, { name: projectName.value }))
const deps = computed(() => controlDeps({ activeProject: () => props.project, canUndo: () => !!props.canUndo, canRedo: () => !!props.canRedo }))
/** Rulers is lit only while it can be pressed: on an empty Canvas it is held and plain, whatever the device keeps (ticket 0921). */
const rulersLit = computed(() => !!props.rulers && !!actions.rulers.enabled?.(deps.value))
/** Rotate canvas shows the woven Bead's Type with its thread (ticket 1082), turned as the saved orientation has it: a
 * twist moves it only once the fingers lift, and a press goes on a quarter clockwise, never unwinding from 270. */
const rotateIcon = computed(() => (props.project ? rotateCanvasIcon(props.project) : 'rotate-canvas'))
const rotateTurn = ref(orientationOf(props.project) ?? 0)
watch(
  () => orientationOf(props.project),
  (orientation) => {
    if (orientation !== undefined) rotateTurn.value = shownTurnTowards(rotateTurn.value, orientation)
  },
)
const onHomepage = computed(() => props.page === 'homepage')
/** The editor's and Convert image's strip gives up words as far as its tools need (`useStripFit`); the Homepage's and
 * its demo's answer to the width alone. */
const fitted = computed(() => !onHomepage.value && !props.demo)
/** The Brand is a link only on the editor and the Academy (ticket 1392). */
const brandLinks = computed(() => !props.demo && (props.page === undefined || props.page === 'editor' || props.page === 'academy'))
const min = computed(() => props.zoomMinPercent ?? MIN_ZOOM_PERCENT)
const max = computed(() => props.zoomMaxPercent ?? MAX_ZOOM_PERCENT)
/** Under the address's language folder when it names one (ticket 1053), which the language switch changes. */
const homepageHref = computed(() => homepageUrl(pagesBase()))

// The Reference image button (ReferenceImage card): with no picture a plain button opening the Convert image picker,
// with one a toggle whose Tooltip says what a press does, with the `I` chip.
const referenceAccept = imageInputAccept()
const referencePickerEl = ref<HTMLElement>()
const referenceTooltip = computed(() => ({
  body: props.referenceImage === 'shown' ? t.value.referenceImage.hideTooltip : props.referenceImage === 'hidden' ? t.value.referenceImage.showTooltip : t.value.referenceImage.addTooltip,
}))
function onReferenceImage() {
  if (props.referenceImage === 'none') referencePickerEl.value?.querySelector<HTMLInputElement>('input[type="file"]')?.click()
  else emit('toggle-reference-image')
}
function onReferenceFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (file) emit('pick-reference-image', file)
  // Picking the same file again still counts as a change.
  input.value = ''
}

// One Tab stop per section (ADR 0075): the panels, the Brand with the coffee link and the right-hand tools. ←/→ step inside
// a section and stop at its ends; ↓ on a panel button (Export's too, ticket 0939) opens its panel, like Enter.
const panelsEl = ref<HTMLElement>()
const centerEl = ref<HTMLElement>()
const controlsEl = ref<HTMLElement>()
const panelsRoving = useRovingFocus(panelsEl, { axis: () => 'horizontal', managesTabIndex: true })
const centerRoving = useRovingFocus(centerEl, { selector: 'a[href]', axis: () => 'horizontal', managesTabIndex: true })
// A phone's Projects library stands among the right-hand tools but keeps its own Tab stop, as the way in it is part of.
const controlsRoving = useRovingFocus(controlsEl, { selector: 'button:not([role="menuitemradio"], .canvas-strip__library button), a[href]', axis: () => 'horizontal', managesTabIndex: true })
/** The right slot's scrolling row (ticket 0843): which of its edges cut a control, so that edge fades. */
const scrollerEl = ref<HTMLElement>()
const cut = useScrollCut(scrollerEl)

const stripEl = ref<HTMLElement>()
useStripFit(
  { strip: stripEl, row: scrollerEl, last: controlsEl },
  {
    enabled: () => fitted.value,
    content: () => [locale.value, projectName.value, !!props.project, props.page, props.referenceImage],
  },
)

/** How much of the row's width a chevron's press scrolls. */
const SCROLL_STEP = 0.8
/** A chevron's press: the scrolling row goes most of its width towards that end. */
function scrollBy(direction: -1 | 1) {
  const row = scrollerEl.value
  row?.scrollBy({ left: direction * row.clientWidth * SCROLL_STEP, behavior: 'smooth' })
}

/** ↓ on a closed panel's button opens it, as Enter does; true when it did. */
function openOnArrowDown(event: KeyboardEvent): boolean {
  const button = event.target as HTMLElement
  if (event.key !== 'ArrowDown' || button.getAttribute('aria-expanded') !== 'false') return false
  event.preventDefault()
  event.stopPropagation()
  button.click()
  return true
}
function onPanelsKeydown(event: KeyboardEvent) {
  if (!openOnArrowDown(event)) panelsRoving.onKeydown(event)
}
function onControlsKeydown(event: KeyboardEvent) {
  if (!openOnArrowDown(event)) controlsRoving.onKeydown(event)
}
</script>

<template>
  <header ref="stripEl" class="canvas-strip no-page-pan" :class="{ 'canvas-strip--homepage': onHomepage, 'canvas-strip--fitted': fitted }" data-testid="canvas-strip">
    <!-- A header: the page's banner, outside main (ticket 0856, ScreenReaders card); inside the Homepage's demo, plain. -->
    <div class="canvas-strip__panels">
      <div ref="panelsEl" class="canvas-strip__panel-buttons" @keydown="onPanelsKeydown" @focusin="panelsRoving.onFocusin">
        <AppButton
          variant="text"
          :action="actions.menu"
          :expanded="openPanel === 'menu'"
          data-testid="strip-menu"
          @click="emit('select-panel', 'menu')"
        >
          <span class="canvas-strip__label">{{ actions.menu.name(t) }}</span>
        </AppButton>
        <IconButton v-if="page === 'convert-image' || page === 'library'" variant="plain" :icon-size="18" :action="actions.close" data-testid="convert-close" @click="emit('close')" />
        <AppButton
          v-if="project"
          variant="text"
          class="canvas-strip__project"
          :action="actions.project"
          :label="projectNamed"
          :aria-label="projectNamed"
          aria-haspopup="dialog"
          :expanded="openPanel === 'project'"
          data-testid="strip-project"
          @click="emit('select-panel', 'project')"
        >
          <span class="canvas-strip__label canvas-strip__project-name" data-user-text>{{ projectName }}</span>
          <span v-if="saveNote && openPanel !== 'project'" class="canvas-strip__note-dot" aria-hidden="true" data-testid="strip-project-dot" />
        </AppButton>
      </div>
      <!-- The Homepage's way into the editor (ticket 0822): its own Tab stops, styled here so the editor's first paint
           draws it as handed over. -->
      <div
        v-if="$slots['way-in']"
        class="canvas-strip__way-in"
        :class="{ 'canvas-strip__way-in--away': wayInAway }"
        :aria-hidden="wayInAway || undefined"
        :inert="wayInAway || undefined"
        data-testid="strip-way-in"
      >
        <slot name="way-in" />
      </div>
    </div>
    <!-- The Brand (tickets 540, 543): the strip's middle slot (without its wordmark the editor's logo stands before Menu); the editor's opens the Homepage, the Homepage's is the page itself. -->
    <div ref="centerEl" class="canvas-strip__center" @keydown="centerRoving.onKeydown" @focusin="centerRoving.onFocusin">
      <component
        :is="brandLinks ? 'a' : 'span'"
        class="canvas-strip__brand"
        :href="brandLinks ? homepageHref : undefined"
        :aria-current="onHomepage ? 'page' : undefined"
        data-testid="canvas-brand"
      >
        <AppLogo class="canvas-strip__mark" :size="22" />
        <!-- On the Homepage the slogan is the brand (ticket 0822). -->
        <RollingSlogan v-if="onHomepage" class="canvas-strip__slogan" />
        <span v-else class="canvas-strip__wordmark">{{ t.app.title }}</span>
      </component>
      <!-- The Homepage's demo says it is one (ticket 0841), where the editor has Buy me a coffee. -->
      <span v-if="demo" class="canvas-strip__demo" data-testid="strip-demo">{{ t.homepage.inside.demoTag }}</span>
      <!-- Buy me a coffee (ticket 560): after the wordmark, keeping the middle once the logo leaves it; only where the strip has room (the editor's fit; the Homepage's from 1024px up), else the Menu row is the way in. -->
      <span v-if="COFFEE_URL && !demo" class="canvas-strip__coffee">
        <IconButton variant="plain" :icon-size="18" :action="actions.coffee" :href="COFFEE_URL" data-testid="strip-coffee" />
      </span>
    </div>
    <div ref="controlsEl" class="canvas-strip__controls" data-testid="canvas-strip-controls" @keydown="onControlsKeydown" @focusin="controlsRoving.onFocusin">
      <!-- A section's divider shown only where the strip lines up from the left (compact fit). -->
      <span v-if="project" class="canvas-strip__section canvas-strip__section--start" aria-hidden="true" />
      <!-- Undo and Redo: the first controls, never scrolled away, as Export is the last; a divider apart from
           the scrolling row. -->
      <div v-if="project" class="canvas-strip__history">
        <IconButton variant="plain" :icon-size="18" :action="actions.undo" :deps="deps" data-testid="strip-undo" @click="emit('undo')" />
        <IconButton variant="plain" :icon-size="18" :action="actions.redo" :deps="deps" data-testid="strip-redo" @click="emit('redo')" />
      </div>
      <span v-if="project" class="canvas-strip__divider" aria-hidden="true" data-testid="strip-divider-history" />
      <!-- Everything between Undo · Redo and Export, in a row that scrolls sideways where the strip is too narrow (ticket 0843). -->
      <div class="canvas-strip__scroll-wrap" data-testid="canvas-strip-scroller-wrap">
        <div ref="scrollerEl" class="canvas-strip__scroller" :data-cut="cut" data-testid="canvas-strip-scroller">
          <!-- Expand (ticket 0830): words only, the icon set has none for it; it keeps the width of the wider word. -->
          <AppButton v-if="expand" class="canvas-strip__expand" size="sm" data-testid="strip-expand" @click="emit('toggle-expand')">
            <span class="canvas-strip__expand-word" :data-other="expand === 'expand' ? t.homepage.inside.collapse : t.homepage.inside.expand">{{
              expand === 'expand' ? t.homepage.inside.expand : t.homepage.inside.collapse
            }}</span>
          </AppButton>
          <div v-if="project" class="canvas-strip__tools">
            <template v-if="referenceImage">
              <IconButton
                variant="plain"
                :icon-size="18"
                :action="actions.referenceImage"
                :selected="referenceImage === 'none' ? undefined : referenceImage === 'shown'"
                :shortcut="referenceImage === 'none' ? '' : undefined"
                :tooltip="referenceTooltip"
                data-testid="strip-reference-image"
                @click="onReferenceImage"
              />
              <span ref="referencePickerEl" hidden>
                <FileButton :label="actions.referenceImage.name(t)" :accept="referenceAccept" tabindex="-1" data-testid="strip-reference-image-input" @change="onReferenceFile" />
              </span>
            </template>
            <IconButton v-if="!demo" variant="plain" :icon-size="18" :action="actions.shelf" data-testid="strip-shelf" @click="emit('open-shelf')" />
            <template v-if="!demo">
              <IconButton v-if="!frameExpanded" variant="plain" :action="actions.rotateCanvas" :deps="deps" data-testid="strip-rotate-canvas" @click="emit('rotate-canvas')">
                <AppIcon :name="rotateIcon" :size="18" :turn="rotateTurn" />
              </IconButton>
              <IconButton variant="plain" :icon-size="18" :action="actions.rulers" :deps="deps" :selected="rulersLit" data-testid="strip-rulers" @click="emit('toggle-rulers')" />
            </template>
          </div>
          <span v-if="project && zoomPercent !== undefined" class="canvas-strip__section" aria-hidden="true" />
          <div v-if="zoomPercent !== undefined && !demo" class="canvas-strip__zoom" :data-zoom-percent="zoomPercent" data-testid="canvas-strip-zoom">
            <IconButton variant="plain" :icon-size="18" :action="actions.zoomIn" :disabled="zoomPercent >= max" :disabled-body="t.tooltips.zoomInLimit" data-testid="zoom-in" @click="emit('zoom-in')" />
            <IconButton variant="plain" :icon-size="18" :action="actions.zoomOut" :disabled="zoomPercent <= min" :disabled-body="t.tooltips.zoomOutLimit" data-testid="zoom-out" @click="emit('zoom-out')" />
            <IconButton variant="plain" :icon-size="18" :action="actions.zoomFit" data-testid="zoom-reset" @click="emit('reset')" />
          </div>
        </div>
        <!-- The row goes on: a chevron where a control is cut; a press scrolls that way. -->
        <span v-if="cut === 'start' || cut === 'both'" class="canvas-strip__more canvas-strip__more--start" aria-hidden="true" data-testid="strip-more-start" @click="scrollBy(-1)"><AppIcon name="chevron-left" :size="12" /></span>
        <span v-if="cut === 'end' || cut === 'both'" class="canvas-strip__more canvas-strip__more--end" aria-hidden="true" data-testid="strip-more-end" @click="scrollBy(1)"><AppIcon name="chevron-left" :size="12" /></span>
      </div>
      <!-- A phone Homepage's Projects library (tickets 0827, 1244): a control of the cluster, so it stands beside
           Language, never on it. -->
      <div v-if="$slots.library" class="canvas-strip__library" data-testid="strip-library">
        <slot name="library" />
      </div>
      <span v-if="project" class="canvas-strip__section" aria-hidden="true" />
      <!-- Language: the Menu's picker again, pinned beside Export so it is always in sight; on every page but the demo. -->
      <PanelPicker
        v-if="!demo"
        toolbar
        :model-value="locale"
        :label="t.languageSwitcher.ariaLabel"
        icon="globe"
        :options="LOCALE_OPTIONS"
        :footer="{ label: t.panels.menu.reportTranslation, testid: 'menu-report-translation' }"
        data-testid="language-switcher"
        @footer="emit('report-translation')"
        @update:model-value="setLocale"
      />
      <span v-if="project && !demo" class="canvas-strip__divider" aria-hidden="true" data-testid="strip-divider-export" />
      <!-- Export (tickets 0652, 0843): the strip's last button, in its right corner, never scrolled away; lit while the
           Export panel is open. -->
      <IconButton
        v-if="project && !demo"
        variant="plain"
        :icon-size="18"
        :action="actions.export"
        aria-haspopup="dialog"
        :expanded="openPanel === 'export'"
        data-testid="strip-export"
        @click="emit('select-panel', 'export')"
      />
    </div>
  </header>
</template>

<style scoped>
/* Three slots (ticket 543): panels left, the Brand centred (until the fit gives up the wordmark), the tools and zoom right. Each is placed by an area name,
 * set once on it; a width changes only the strip's template, so no two can be given one place (ticket 1244). */
.canvas-strip {
  position: relative;
  display: grid;
  flex: none;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  grid-template-areas: 'start center end';
  align-items: center;
  gap: var(--space-8);
  box-sizing: border-box;
  /* As tall as its tallest item plus 1px above and below (ticket 544); --strip-height is the same rule for the
   * Homepage, which has the same strip. The top corners follow the canvas box's curve. */
  min-height: var(--strip-height);
  padding: var(--bar-pad) var(--space-10) var(--bar-pad) var(--space-16);
  color: var(--ink);
  border: 1px solid color-mix(in srgb, var(--box-muted) 22%, transparent);
  border-top: 0;
  border-radius: var(--canvas-box-radius) var(--canvas-box-radius) 0 0;
}

/* The strip's widths are its shell's (ticket 0797): the screen for the editor, the Homepage's box for its strip, the
 * demo's own box in What's inside. Menu and Project fit in a 320px window in the longest language (473). */
@container shell (max-width: 340px) {
  .canvas-strip {
    gap: var(--space-4);
    padding-left: var(--space-8);
  }
}

.canvas-strip__panels {
  grid-area: start;
  display: flex;
  align-items: center;
  justify-self: start;
  gap: var(--space-8);
  min-width: 0;
  max-width: 100%;
}

.canvas-strip__panel-buttons {
  grid-area: start;
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
}

/* Where the left slot is short of room, the Project button gives way first: its name is cut sooner (ticket 0858). */
.canvas-strip__panel-buttons > :deep(.app-tooltip:has(> .canvas-strip__project)),
.canvas-strip__panel-buttons :deep(.canvas-strip__project) {
  min-width: 0;
}

/* The Homepage's way into the editor (ticket 0822; Homepage card): `sm` buttons 8px apart, beside Menu. */
.canvas-strip__way-in {
  grid-area: way;
  justify-self: center;
  display: flex;
  align-items: center;
  gap: var(--space-8);
  transition: opacity var(--duration-base) var(--ease-standard);
}

/* Away on the Welcome section (ticket 0830): not shown, not pressed and not read, but its room kept, so the slogan
 * never moves; it fades back in as the page turns to the second section. */
.canvas-strip__way-in--away {
  visibility: hidden;
  opacity: 0;
  transition:
    opacity var(--duration-base) var(--ease-standard),
    visibility 0s linear var(--duration-base);
}

/* Under 1000px Projects library's name hides, its icon and count staying; a screen reader still hears it. */
@container shell (max-width: 999px) {
  .canvas-strip__way-in :deep(.canvas-strip__way-in-name) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
}

/* Under 1024px the Homepage's and its demo's words go and the icons stay; the editor's go as its fit says. Either way
 * the label stays in the page for a screen reader. */
@container shell (max-width: 1023px) {
  .canvas-strip:not(.canvas-strip--fitted) .canvas-strip__label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
}

/* The save reminder waiting in the Project panel (ticket 1192): an accent dot on the Project icon's top-right corner (its
 * 15px box after the text button's padding), like a badge, so the Project's name keeps its place with or without it. */
.canvas-strip__panel-buttons :deep(.canvas-strip__project) {
  position: relative;
}

.canvas-strip__note-dot {
  position: absolute;
  top: calc(50% - var(--note-dot-icon) / 2 - var(--note-dot-size) / 2);
  inset-inline-start: calc(var(--space-6) + var(--note-dot-icon) - var(--note-dot-size) / 2);
  width: var(--note-dot-size);
  height: var(--note-dot-size);
  background: var(--accent-strong);
  border-radius: var(--radius-full);
  pointer-events: none;
}

/* The open Project's name (ticket 0858): one line, cut with an ellipsis, so a long one never crowds the Brand. */
.canvas-strip__project-name {
  min-width: 0;
  max-width: var(--strip-project-name-max);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@container shell (max-width: 1023px) {
  .canvas-strip:not(.canvas-strip--fitted) .canvas-strip__coffee {
    display: none;
  }
}

/* The right slot holds the tools, the zoom and Export as one cluster. On a phone, too narrow for it, everything before
 * Export scrolls sideways and Export stays whole at the end (ticket 0843). */
.canvas-strip__controls {
  grid-area: end;
  display: flex;
  align-items: center;
  justify-self: end;
  gap: var(--space-2);
  min-width: 0;
  max-width: 100%;
}

.canvas-strip__controls > .icon-btn-wrap {
  flex: none;
}

/* Undo · Redo, pinned at the cluster's start like Export at its end. */
.canvas-strip__history {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-2);
}

/* The strip's divider: 1px, `box-muted` at 22%. It cancels the cluster's 2px gaps, so it sits flush between two buttons'
 * boxes (the icons inside have room of their own) and costs the 800px tablet only its own pixel. */
.canvas-strip__divider {
  flex: none;
  width: 1px;
  height: var(--strip-divider-height);
  margin: 0 calc(-1 * var(--space-2));
  background: color-mix(in srgb, var(--box-muted) 22%, transparent);
}

/* The scrolling row fades its edge where a control is cut, so the row shows it goes on; a swipe scrolls it. */
.canvas-strip__scroller {
  --fade-start: 0px;
  --fade-end: 0px;

  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
}

.canvas-strip__scroll-wrap {
  position: relative;
  display: flex;
  min-width: 0;
}

/* The cue that the row goes on: a small chevron over the faded edge. */
.canvas-strip__more {
  position: absolute;
  top: 0;
  display: grid;
  place-items: center;
  width: var(--strip-fade);
  height: 100%;
  color: var(--ink);
  cursor: pointer;
}

.canvas-strip__more--start {
  left: 0;
}

.canvas-strip__more--end {
  right: 0;
  transform: scaleX(-1);
}

.canvas-strip__scroller::-webkit-scrollbar {
  display: none;
}

.canvas-strip__scroller:not([data-cut='none']) {
  mask-image: linear-gradient(to right, transparent, var(--ink) var(--fade-start), var(--ink) calc(100% - var(--fade-end)), transparent);
}

.canvas-strip__scroller:is([data-cut='start'], [data-cut='both']) {
  --fade-start: var(--strip-fade);
}

.canvas-strip__scroller:is([data-cut='end'], [data-cut='both']) {
  --fade-end: var(--strip-fade);
}

/* Expand: `--control-height-small`, 28px, 8px before the tools. The word not read lies hidden in the same cell. */
.canvas-strip .canvas-strip__expand {
  flex: none;
  height: var(--control-height-small);
  margin-right: var(--space-6);
}

.canvas-strip__expand-word {
  display: inline-grid;
}

.canvas-strip__expand-word::after {
  content: attr(data-other);
  grid-area: 1 / 1;
  height: 0;
  visibility: hidden;
}

.canvas-strip__tools,
.canvas-strip__zoom {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-2);
}

.canvas-strip__center {
  grid-area: center;
  display: flex;
  align-items: center;
  gap: var(--space-8);
}

.canvas-strip__brand {
  display: flex;
  align-items: center;
  gap: var(--space-8);
  color: var(--ink);
  text-decoration: none;
}

.canvas-strip__mark {
  color: var(--accent);
}

.canvas-strip__wordmark {
  display: none;
  font: var(--type-brand);
  letter-spacing: var(--tracking-brand);
}

@container shell (min-width: 1024px) {
  .canvas-strip:not(.canvas-strip--fitted) .canvas-strip__wordmark {
    display: inline;
  }
}

.canvas-strip--fitted .canvas-strip__wordmark {
  display: inline;
}

/* The demo's tag: `meta-small` in `accent-strong` on `accent` at 12%, `radius-full`, padding 2 8, never cut. */
.canvas-strip__demo {
  flex: none;
  padding: var(--space-2) var(--space-8);
  font: var(--type-meta-small);
  color: var(--accent-strong);
  white-space: nowrap;
  background: color-mix(in srgb, var(--accent) 12%, transparent);
  border-radius: var(--radius-full);
}

a.canvas-strip__brand:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
  border-radius: var(--radius-xs);
}

/* The demo's phone strip has no Brand and gives the room to the controls; the Homepage's keeps its slogan, and the
 * editor's fit decides for itself. */
@container shell (max-width: 743px) {
  .canvas-strip:not(.canvas-strip--homepage):not(.canvas-strip--fitted) {
    grid-template-columns: auto minmax(0, 1fr);
    grid-template-areas: 'start end';
  }

  .canvas-strip:not(.canvas-strip--homepage):not(.canvas-strip--fitted) .canvas-strip__center {
    display: none;
  }
}

/* The Homepage's left slot is as wide as Menu and its way in need: the slogan stays centred while there is room and moves
 * right where there is not, the zoom scrolling (ticket 0822). */
.canvas-strip--homepage {
  grid-template-columns: minmax(max-content, 1fr) auto minmax(0, 1fr);
}

/* Under 744px the way in has no room beside Menu and the slogan: it takes a row of its own under them, centred. */
@container shell (max-width: 743px) {
  .canvas-strip--homepage {
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    padding-bottom: var(--space-8);
  }

  .canvas-strip--homepage .canvas-strip__panels {
    display: contents;
  }

  .canvas-strip--homepage:has(.canvas-strip__way-in) {
    grid-template-areas:
      'start center end'
      'way way way';
  }
}

/* A phone's Homepage strip has no zoom (Homepage card): the slogan takes its room. The way in is the phone bar's;
 * Projects library's icon and count stand on the right, 36px tall (ticket 0827). The slogan stays centred while there
 * is room and moves over where the narrowest phones have none. */
@container shell (max-width: 480px) {
  .canvas-strip--homepage {
    grid-template-columns: minmax(max-content, 1fr) auto minmax(max-content, 1fr);
    padding-bottom: var(--bar-pad);
  }

  .canvas-strip--homepage .canvas-strip__zoom {
    display: none;
  }
}

/* Where a phone is too narrow for them all, the slogan's side gives way, never a control (ticket 1244): first the
 * strip's spacing, then the X1 mark before the slogan. */
@container shell (max-width: 380px) {
  .canvas-strip--homepage {
    gap: var(--space-4);
    padding-left: var(--space-8);
  }
}

@container shell (max-width: 340px) {
  .canvas-strip--homepage:has(.canvas-strip__library) .canvas-strip__mark {
    display: none;
  }
}

.canvas-strip__library {
  display: flex;
  flex: none;
  margin-inline-end: var(--space-6);
}

.canvas-strip__library :deep(.app-button) {
  height: var(--phone-library);
  padding: 0 var(--space-10);
}

/* Language off the editor: the code alone ("EN"), as wide as an icon button at least; the globe and the chevron come
 * back from 1024px up. */
.canvas-strip:not(.canvas-strip--fitted) .canvas-strip__controls :deep(:is(.panel-picker__lead, .panel-picker__chevron)) {
  display: none;
}

.canvas-strip__controls :deep(.panel-picker--toolbar .panel-picker__button) {
  justify-content: center;
  min-width: var(--control-height-plain);
  padding: 0 var(--space-4);
}

@container shell (min-width: 1024px) {
  .canvas-strip:not(.canvas-strip--fitted) .canvas-strip__controls :deep(:is(.panel-picker__lead, .panel-picker__chevron)) {
    display: inline-flex;
  }

  .canvas-strip:not(.canvas-strip--fitted) .canvas-strip__controls :deep(.panel-picker--toolbar .panel-picker__button) {
    justify-content: flex-start;
    min-width: 0;
    padding: 0 var(--space-4) 0 var(--space-6);
  }
}

/* A 320px window: the pinned Language gives back the room its code's padding had, so the whole cluster fits. */
@container shell (max-width: 340px) {
  .canvas-strip__controls :deep(.panel-picker--toolbar .panel-picker__button) {
    min-width: 0;
    padding: 0 var(--space-2);
  }

  .canvas-strip__controls :deep(.icon-btn--plain) {
    width: calc(var(--control-height-plain) - var(--space-4));
  }
}

/* The editor's fit (CanvasStrip card, Room). A section's divider shows only in compact. */
.canvas-strip__section {
  display: none;
}

/* Centred while the wordmark shows and there is room: a side that needs more than a third pushes the Brand over, its own tools never cut. */
.canvas-strip--fitted {
  grid-template-columns: minmax(max-content, 1fr) auto minmax(max-content, 1fr);
}

.canvas-strip--fitted[data-fit~='menu-word'] [data-testid='strip-menu'] .canvas-strip__label,
.canvas-strip--fitted[data-fit~='compact'] .canvas-strip__project-name {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.canvas-strip--fitted[data-fit~='wordmark'] .canvas-strip__wordmark,
.canvas-strip--fitted[data-fit~='logo'] .canvas-strip__brand,
.canvas-strip--fitted[data-fit~='coffee'] .canvas-strip__coffee,
.canvas-strip--fitted[data-fit~='language-code'] .canvas-strip__controls :deep(:is(.panel-picker__value, .panel-picker__chevron)) {
  display: none;
}

.canvas-strip--fitted[data-fit~='language-code'] .canvas-strip__controls :deep(.panel-picker--toolbar .panel-picker__button) {
  justify-content: center;
  min-width: var(--control-height-plain);
  padding: 0 var(--space-4);
}

/* Without its wordmark the logo stands before Menu; Buy me a coffee keeps the middle until it goes. */
.canvas-strip--fitted[data-fit~='wordmark'] {
  grid-template-columns: auto minmax(max-content, 1fr) auto minmax(max-content, 1fr);
  grid-template-areas: 'brand start center end';
}

.canvas-strip--fitted[data-fit~='coffee'] {
  grid-template-columns: auto minmax(max-content, 1fr) minmax(max-content, 1fr);
  grid-template-areas: 'brand start end';
}

.canvas-strip--fitted[data-fit~='wordmark'] .canvas-strip__center {
  display: contents;
}

.canvas-strip--fitted[data-fit~='wordmark'] .canvas-strip__brand {
  grid-area: brand;
}

.canvas-strip--fitted[data-fit~='wordmark'] .canvas-strip__coffee {
  grid-area: center;
}

/* Compact: one row from the left, a divider between sections; the free room is shared equally by
 * the dividers, which close up to a pixel where there is none. */
.canvas-strip--fitted[data-fit~='compact'] {
  display: flex;
  gap: var(--space-4);
  padding-left: var(--space-8);
}

.canvas-strip--fitted[data-fit~='compact'] .canvas-strip__brand {
  flex: none;
  order: -1;
}

.canvas-strip--fitted[data-fit~='compact'] .canvas-strip__panels {
  flex: none;
}

.canvas-strip--fitted[data-fit~='compact'] .canvas-strip__controls {
  flex: 1;
}

.canvas-strip--fitted[data-fit~='compact'] .canvas-strip__scroll-wrap {
  flex: 1 1 auto;
}

.canvas-strip--fitted[data-fit~='compact'] .canvas-strip__scroller {
  flex: 1;
}

.canvas-strip--fitted[data-fit~='compact'] :is(.canvas-strip__divider, .canvas-strip__section) {
  display: flex;
  flex: 1 0 1px;
  justify-content: center;
  width: auto;
  height: var(--strip-divider-height);
  margin: 0 calc(-1 * var(--space-2));
  background: none;
}

.canvas-strip--fitted[data-fit~='compact'] :is(.canvas-strip__divider, .canvas-strip__section)::before {
  content: '';
  width: 1px;
  background: color-mix(in srgb, var(--box-muted) 22%, transparent);
}

/* A finger needs a bigger target than the pointer's 30px (responsive.md "Input, not width"). */
@media (pointer: coarse) {
  .canvas-strip__controls :deep(.icon-btn--plain) {
    width: var(--touch-target);
    height: var(--touch-target);
  }

  .canvas-strip__controls :deep(.panel-picker--toolbar .panel-picker__button) {
    min-width: var(--touch-target);
  }

  /* The last step before the tools scroll: all closer. Each button is narrower (1.5rem) and still 44px tall, its
   * hit area no wider than it, which would otherwise scroll the row. */
  .canvas-strip--fitted[data-fit~='tight'] :deep(.ui-control::before) {
    width: 100%;
  }

  .canvas-strip--fitted[data-fit~='tight'] .canvas-strip__controls :deep(.icon-btn--plain),
  .canvas-strip--fitted[data-fit~='tight'] .canvas-strip__panels :deep(.app-button) {
    width: calc(var(--control-height-plain) - var(--space-6));
    min-width: 0;
    padding: 0;
  }

  .canvas-strip--fitted[data-fit~='tight'] .canvas-strip__controls :deep(.panel-picker--toolbar .panel-picker__button) {
    min-width: calc(var(--control-height-plain) - var(--space-6));
    padding: 0;
  }
}

.canvas-strip--fitted[data-fit~='tight'] {
  padding-inline: var(--space-4);
}

.canvas-strip--fitted[data-fit~='tight'],
.canvas-strip--fitted[data-fit~='tight'] :is(.canvas-strip__panel-buttons, .canvas-strip__controls, .canvas-strip__history, .canvas-strip__scroller, .canvas-strip__tools, .canvas-strip__zoom) {
  gap: 0;
}

.canvas-strip--fitted[data-fit~='tight'] :is(.canvas-strip__divider, .canvas-strip__section) {
  margin-inline: 0;
}
</style>
