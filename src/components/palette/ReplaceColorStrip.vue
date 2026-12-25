<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { useBeadColorsList, type BeadColors } from '../../composables/palette/useBeadColors'
import { useColorLabels } from '../../composables/palette/useColorLabels'
import { useReplaceColor, type ReplaceOpener, type Replacing } from '../../composables/palette/useReplaceColorFlow'
import { pointingAt } from '../../composables/ui/pointingAt'
import { useElementSize } from '../../composables/ui/useElementSize'
import { useOverlayLayer } from '../../composables/ui/useOverlayLayer'
import { useRovingFocus } from '../../composables/ui/useRovingFocus'
import { colorCatalogOf, offeredBeads } from '../../domain/beads'
import type { PaletteColor } from '../../domain/palette'
import { plural } from '../../i18n/plural'
import { useI18n } from '../../i18n/useI18n'
import BeadSection from '../project/BeadSection.vue'
import AppButton from '../ui/AppButton.vue'
import AppSwatch from '../ui/AppSwatch.vue'
import IconButton from '../ui/IconButton.vue'
import SegmentedControl from '../ui/form/SegmentedControl.vue'
import BeadColorList from './BeadColorList.vue'
import CustomColorPanel from './CustomColorPanel.vue'

// Low along the bottom, so the beads that change stay in sight. It mounts anew each time it opens.
const props = defineProps<{ replacing: Replacing }>()
const flow = useReplaceColor()!

const { t, locale } = useI18n()
const rootEl = ref<HTMLElement>()
const rowEl = ref<HTMLElement>()
const titleId = useId()
const old = computed(() => props.replacing.color)

const sections = computed(() => props.replacing.offered.sections.filter((section) => section.colors.length > 0))
const { labelOf, replaceLabelOf } = useColorLabels(() => props.replacing.offered.colors)
/** "B · DB200 Opaque White". */
function fullName(color: PaletteColor): string {
  const letter = props.replacing.letters[color.hex]
  return letter ? `${letter} · ${labelOf(color).text}` : labelOf(color).text
}
const isWorn = (color: PaletteColor) => color.id === props.replacing.worn?.id
/** With all of several colors chosen there is no one old color. */
const putsBack = (color: PaletteColor) => color.id === old.value?.id && !isWorn(color)

const title = computed(() => (old.value ? replaceLabelOf(old.value) : plural(locale.value, props.replacing.colors.length, t.value.replaceColor.titleMany)))

const choiceEl = ref<HTMLElement>()
const choiceRoving = useRovingFocus(choiceEl, { selector: '[role="radio"]', axis: () => 'horizontal', managesTabIndex: true })
const roving = useRovingFocus(rowEl, { selector: '.swatch__chip', axis: () => 'horizontal', managesTabIndex: true })
const wornSwatch = () => rowEl.value?.querySelector<HTMLElement>('[aria-pressed="true"]')
/** A mouse with one wheel scrolls the row too. */
function onWheel(event: WheelEvent) {
  if (event.currentTarget instanceof HTMLElement && !event.deltaX) event.currentTarget.scrollLeft += event.deltaY
}
watch(() => props.replacing.worn?.id, () => void nextTick(() => wornSwatch()?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })))

const searching = ref(false)
const tab = ref<'bead' | 'custom'>('bead')
const tabsId = useId()
const tabs = computed(() => [
  { value: 'bead' as const, label: t.value.palette.addTabBead },
  { value: 'custom' as const, label: t.value.palette.addTabCustom },
])
const beadColors = useBeadColorsList()
const chooserBead = computed(() => beadColors?.chooser?.bead.value)
const listed = computed<BeadColors | undefined>(() => {
  const chooser = beadColors?.chooser
  if (!chooser) return undefined
  const { remove: _remove, report: _report, ...rest } = chooser
  const codeOf = (code: string) => ({ catalog: colorCatalogOf(chooserBead.value?.id) ?? '', code })
  return { ...rest, choose: (hex, code) => flow.choose(hex, codeOf(code)), preview: (hex, code) => flow.preview(hex, code ? codeOf(code) : undefined) }
})
beadColors?.resetChooser?.()
watch(() => searching.value && chooserBead.value?.id, (id) => id && void beadColors?.chooser?.load())

const ZOOM = '[data-testid="canvas-strip-zoom"]'
const CANVAS = '[data-testid="canvas-scroll"]'
/** What it was opened from, which works on beside it, as the zoom buttons do. */
const OPENED_FROM: Partial<Record<ReplaceOpener, string>> = {
  'colors-used': '[data-testid="panel-dropdown"]',
  'beads-needed': '[data-testid="frame-popover"], .margin-rails__facts, .margin-rails__beads',
  selection: '[data-testid="context-bar-replace-color"]',
}
/** A finger on the Canvas may be the first of a pinch: one
 * that lifts alone closes the strip (usePinchPan). */
function keepsPress(event: PointerEvent): boolean {
  const target = event.target
  if (!(target instanceof Element)) return false
  if (target.closest(ZOOM)) return true
  const from = OPENED_FROM[props.replacing.opener]
  if (from && target.closest(from)) return true
  return event.pointerType === 'touch' && target.closest(CANVAS) !== null
}
useOverlayLayer({ isOpen: () => true, root: () => rootEl.value, close: () => flow.close(), keepsPress })

const { height } = useElementSize(rootEl, { box: 'border-box' })
function tellTop() {
  if (rootEl.value) flow.menuTop.value = rootEl.value.getBoundingClientRect().top
}
// A frame later: the panel it resizes is watched for its size too, and one resize inside another's report is an error.
watch(height, () => requestAnimationFrame(tellTop))

// Taken before the strip hides the Tool pill, whose tile it may be.
const opener = document.activeElement
onMounted(() => {
  tellTop()
  ;(choiceEl.value?.querySelector<HTMLElement>('[aria-checked="true"]') ?? wornSwatch() ?? rootEl.value)?.focus()
})
onBeforeUnmount(() => {
  flow.menuTop.value = undefined
  beadColors?.resetChooser?.()
  const active = document.activeElement
  if (active !== document.body && !rootEl.value?.contains(active)) return
  void nextTick(() => opener instanceof HTMLElement && opener.isConnected && opener.focus({ preventScroll: true }))
})
</script>

<template>
  <div ref="rootEl" class="replace-strip" role="dialog" :aria-labelledby="titleId" tabindex="-1" data-replace-strip data-testid="replace-strip">
    <div v-if="searching" class="replace-strip__more" data-testid="replace-strip-more">
      <div class="replace-strip__choosers">
        <span :id="tabsId" hidden>{{ t.replaceColor.searchMore }}</span>
        <SegmentedControl v-model="tab" class="replace-strip__tabs" :options="tabs" :labelledby="tabsId" data-testid="replace-strip-tabs" />
        <BeadSection v-if="listed && tab === 'bead'" class="replace-strip__beads" :bead="chooserBead" :candidates="offeredBeads()" @pick="beadColors?.chooseBead?.($event)" />
      </div>
      <div class="replace-strip__panels">
        <div v-if="listed" class="replace-strip__panel" :class="{ 'replace-strip__panel--unseen': tab !== 'bead' }" :inert="tab !== 'bead' || undefined">
          <BeadColorList :key="chooserBead?.id" :colors="listed" low />
        </div>
        <div v-if="tab === 'custom'" class="replace-strip__panel replace-strip__panel--custom">
          <CustomColorPanel inline :color="(replacing.worn ?? replacing.colors[0]!.color).hex" @settle="flow.choose($event)" @add="flow.choose($event)" />
        </div>
      </div>
    </div>
    <div class="replace-strip__row">
      <div class="replace-strip__head">
        <span v-if="old" class="replace-strip__old" :style="{ backgroundColor: old.hex }" aria-hidden="true" />
        <span class="replace-strip__names">
          <span :id="titleId" class="replace-strip__title">{{ title }}</span>
          <span class="replace-strip__count" data-testid="replace-strip-count">{{ plural(locale, replacing.count, t.projects.beads) }}</span>
        </span>
      </div>
      <div v-if="replacing.colors.length > 1" ref="choiceEl" class="replace-strip__colors replace-strip__colors--choice" role="radiogroup" :aria-label="t.replaceColor.colorsToReplace" data-testid="replace-strip-choice" @keydown="choiceRoving.onKeydown" @focusin="choiceRoving.onFocusin" @wheel.passive="onWheel">
        <AppButton class="replace-strip__all" variant="in-box" size="sm" role="radio" :aria-checked="!old" :selected="!old" :aria-pressed="undefined" data-testid="replace-strip-all" @click="flow.narrow()">{{ t.replaceColor.all }}</AppButton>
        <AppSwatch
          v-for="{ color } in replacing.colors"
          :key="color.id"
          role="radio"
          :color="color.hex"
          :label="fullName(color)"
          :selected="color.id === old?.id"
          :tooltip-name="fullName(color)"
          tooltip-body=""
          data-testid="replace-strip-choose"
          :data-hex="color.hex"
          @select="flow.narrow(color.hex)"
        />
      </div>
      <span class="replace-strip__rule replace-strip__rule--head" aria-hidden="true" />
      <div ref="rowEl" class="replace-strip__colors" role="group" :aria-label="t.palette.pickerLabel" data-testid="replace-strip-colors" @keydown="roving.onKeydown" @focusin="roving.onFocusin" @wheel.passive="onWheel">
        <template v-for="(section, index) in sections" :key="section.id">
          <span v-if="index > 0" class="replace-strip__rule" aria-hidden="true" />
          <AppSwatch
            v-for="color in section.colors"
            :key="color.id"
            class="replace-strip__swatch"
            :color="color.hex"
            :label="fullName(color)"
            :selected="isWorn(color)"
            :mark="putsBack(color) ? 'undo' : undefined"
            :tooltip-name="putsBack(color) ? t.replaceColor.putBack : fullName(color)"
            tooltip-body=""
            data-testid="replace-strip-color"
            :data-hex="color.hex"
            v-on="pointingAt(() => flow.preview(color.hex), flow.preview)"
            @select="flow.choose(color.hex)"
          />
        </template>
      </div>
      <AppButton class="replace-strip__search" variant="in-box" size="sm" icon="plus" :expanded="searching" data-testid="replace-strip-search" @click="searching = !searching">{{ t.replaceColor.searchMore }}</AppButton>
      <IconButton class="replace-strip__close" variant="plain" icon="close" :label="t.toolPill.close" :icon-size="16" tooltip data-testid="replace-strip-close" @click="flow.close()" />
    </div>
  </div>
</template>

<style scoped>
.replace-strip {
  position: absolute;
  right: var(--space-8);
  bottom: calc(var(--space-8) + var(--bar-bottom-inset, 0px));
  left: var(--space-8);
  z-index: var(--z-popover);
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  max-height: calc(100% - var(--strip-height) - 2 * var(--space-8) - var(--bar-bottom-inset, 0px));
  container: replace-strip / inline-size;
  color: var(--ink);
  background: var(--overlay-fill);
  border: 1px solid var(--overlay-line);
  border-radius: var(--radius-xl);
  box-shadow: var(--elevation-3);
}

.replace-strip:focus {
  outline: none;
}

.replace-strip__row {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-12);
  padding: var(--space-10) var(--space-14);
}

.replace-strip__head {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-8);
  min-width: 0;
}

.replace-strip__old {
  flex: none;
  width: var(--space-20);
  height: var(--space-20);
  border-radius: var(--radius-sm);
  box-shadow: inset 0 0 0 1px var(--swatch-edge);
}

.replace-strip__names {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.replace-strip__title {
  font: var(--type-control);
}

.replace-strip__count {
  font: var(--type-meta-small);
  color: var(--muted);
}

.replace-strip__rule {
  flex: none;
  width: 1px;
  height: var(--replace-rule);
  background: var(--panel-rule);
}

/* The padding holds the rings and the hit area, and lets the last color scroll clear of the fade. */
.replace-strip__colors {
  --swatch-size: var(--replace-swatch);
  --swatch-gap: var(--overlay-fill);
  display: flex;
  flex: 1 1 0;
  align-items: center;
  gap: var(--space-6);
  min-width: 0;
  margin: calc(var(--space-6) * -1) 0 calc(var(--space-6) * -1) calc(var(--space-10) * -1);
  padding: var(--space-6) var(--space-24) var(--space-6) var(--space-10);
  overflow-x: auto;
  overscroll-behavior: contain;
  scroll-padding-inline: var(--space-10) var(--space-24);
  scrollbar-width: none;
  mask-image: linear-gradient(to right, transparent, black var(--space-6), black calc(100% - var(--space-24)), transparent);
}

/* The Selection's colors: as wide as they are, up to a part of the strip. The chosen one's ring is ink, never the
   accent of the color the beads wear. */
.replace-strip__colors--choice {
  --swatch-gap: var(--panel);
  --ring: var(--ink);
  flex: 0 1 auto;
  max-width: var(--replace-choice-most);
}

.replace-strip__all {
  flex: none;
}

.replace-strip__colors::-webkit-scrollbar {
  display: none;
}

.replace-strip__colors :deep(.swatch) {
  flex: none;
}

/* Half the gap on every side. */
.replace-strip__colors :deep(.swatch__chip) {
  position: relative;
}

.replace-strip__colors :deep(.swatch__chip)::before {
  position: absolute;
  inset: calc(var(--space-6) / -2);
  content: '';
}

/* With half the gap on both sides, a whole touch target. */
@media (pointer: coarse) {
  .replace-strip__colors {
    --swatch-size: calc(var(--touch-target) - var(--space-6));
  }
}

.replace-strip__search,
.replace-strip__close {
  flex: none;
}

.replace-strip__more {
  display: flex;
  flex: 0 1 auto;
  flex-direction: column;
  gap: var(--space-12);
  min-height: 0;
  padding: var(--space-12) var(--space-14);
  overflow-y: auto;
  overscroll-behavior: contain;
  border-bottom: 1px solid var(--panel-rule);
}

.replace-strip__choosers {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-12);
}

.replace-strip__tabs {
  flex: none;
  width: min(var(--replace-tabs-width), 100%);
}

.replace-strip__choosers > .replace-strip__beads {
  flex: 1 1 var(--replace-tabs-width);
  min-width: 0;
  padding: 0;
}

/* The two share one cell, so the tabs stay where pressed. */
.replace-strip__panels {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}

.replace-strip__panel {
  grid-area: 1 / 1;
}

.replace-strip__panel--unseen {
  visibility: hidden;
}

.replace-strip__panel--custom {
  justify-self: center;
}

/* A phone: the colors take a line of their own. */
@container replace-strip (width < 640px) {
  .replace-strip__row {
    flex-wrap: wrap;
  }

  .replace-strip__head {
    flex: 1 1 min-content;
    min-width: min-content;
  }

  .replace-strip__more {
    padding-inline: var(--space-10);
  }

  .replace-strip__rule--head {
    display: none;
  }

  .replace-strip__colors {
    flex: 1 0 100%;
    order: 1;
    box-sizing: border-box;
    max-width: none;
  }
}

:root[data-theme='contrast'] .replace-strip {
  border: 2px solid var(--line-strong);
  box-shadow: none;
}
</style>
