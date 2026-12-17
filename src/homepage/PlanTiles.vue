<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import AppButton from '../components/ui/AppButton.vue'
import AppIcon from '../components/ui/AppIcon.vue'
import InfoTooltipButton from '../components/ui/InfoTooltipButton.vue'
import { fillBlanks } from '../domain/fillBlanks'
import { useI18n } from '../i18n/useI18n'
import FreeList from './FreeList.vue'
import FreeToUse from './FreeToUse.vue'
import { freeListRows } from './freeList'

// The plan tiles (ticket 220; Homepage card): "Three ways to use it". No account opens the editor and lists everything
// free, grown as the page scrolls (0742); Free account leads to sign-in (0391); Pro greyed out, stamped Coming soon.
// A new visitor off a phone has one plan, so no tiles: Free to use, the whole list beside its way in (ticket 0947).
const props = defineProps<{
  /** The free list's height, in the tile's own px, as far as the page has grown it; unset, the whole list. */
  freeHeight?: number
  /** Whether the whole list is out, so its foot no longer fades. */
  freeOpen?: boolean
  /** Drawn for a phone: stacked, the phone bar's main button the way in. */
  phone?: boolean
  /** No Projects saved: No account alone, its own heading and line, so a first visit doesn't end on Coming soon (ticket
   * 0871); Free account and Pro come back once the visitor has stayed. */
  isNew?: boolean
}>()
const emit = defineEmits<{
  makeFirstProject: []
  openEditor: []
  /** Create free account: the editor, on the Sign in Subpanel (ticket 0391). */
  createAccount: []
}>()
const { t, locale } = useI18n()
/** The heading: the three plans', or No account's alone. */
const heading = computed(() => (props.isNew ? t.value.homepage.plans.alone : t.value.homepage.plans).heading)
const rows = computed(() => freeListRows(t.value, locale.value))
/** The free list's rows a phone shows before Show all opens the rest in place. */
const PHONE_ROWS = 6
const allShown = ref(false)
const cut = computed(() => props.phone && !allShown.value && rows.value.length > PHONE_ROWS)
const shownRows = computed(() => (cut.value ? rows.value.slice(0, PHONE_ROWS) : rows.value))

/** Pro, still switched off (ticket 0391): its id, its index among the tiles and the noise its stamp's ink is worn by. */
const OFF = [{ id: 'pro', tileIndex: 2, frequency: '0.8 0.65', seed: 11 }] as const
/** Free account and Pro after No account: neither to a new visitor (ticket 0871). */
const laterPlansShown = computed(() => !props.isNew)
const offShown = computed(() => (laterPlansShown.value ? OFF : []))
/** A new visitor off a phone: Free to use, no tiles (ticket 0947), centred in the room (1060). */
const alone = computed(() => props.isNew && !props.phone)
/** The free list's window and its tile, for the page to measure the growth from. */
const freeWindow = shallowRef<HTMLElement>()
const freeTile = shallowRef<HTMLElement>()
defineExpose({ freeWindow, freeTile })
</script>

<template>
  <section class="plans" :class="{ 'plans--phone': phone, 'plans--alone': alone }" aria-labelledby="homepage-plans" data-testid="homepage-plans">
    <FreeToUse v-if="alone" @make-first-project="emit('makeFirstProject')" />
    <template v-else>
      <!-- A new visitor's Accounts and Pro line waits in an Info button beside the heading (ticket 0946). -->
      <header class="plans__head" :class="{ 'plans__head--alone': isNew }">
        <h2 id="homepage-plans" class="plans__heading">{{ heading }}</h2>
        <InfoTooltipButton v-if="isNew" :label="t.homepage.plans.alone.info" :body="t.homepage.plans.alone.why" data-testid="plans-info" />
        <p v-else class="plans__why" data-testid="plans-why"><AppIcon name="info" :size="16" />{{ t.homepage.plans.why }}</p>
      </header>
      <div class="plans__grid">
        <article ref="freeTile" class="plan plan--current" aria-current="true" data-testid="plan-no-account">
          <span class="plan__here" aria-hidden="true" data-testid="plan-you-are-here">
            <span class="plan__note">{{ t.homepage.plans.youAreHere }}</span>
            <svg class="plan__arrow" width="36" height="30" viewBox="0 0 36 30"><path d="M4 4 C 10 14, 18 20, 30 22 M20 24 L31 22 L24 13" /></svg>
          </span>
          <span class="plan__strand" aria-hidden="true"><span class="plan__bead" /></span>
          <h3 class="plan__name">
            {{ t.homepage.plans.tiles[0].name
            }}<span v-if="phone" class="plan__here-chip" aria-hidden="true" data-testid="plan-here-chip">{{ t.homepage.plans.youAreHere }}</span>
          </h3>
          <p class="plan__price">
            <b>{{ t.homepage.plans.tiles[0].price }}</b
            ><span>{{ t.homepage.plans.tiles[0].meta }}</span>
          </p>
          <p class="plan__text">{{ t.homepage.plans.tiles[0].text }}</p>
          <AppButton v-if="!phone" class="plan__button" variant="primary" @click="emit('openEditor')">
            {{ t.homepage.plans.tiles[0].button }}
          </AppButton>
          <p id="homepage-free" class="plan__free-head">{{ t.homepage.plans.free.heading }}</p>
          <div
            ref="freeWindow"
            class="plan__free"
            :class="{ 'plan__free--fading': !freeOpen }"
            :style="freeHeight === undefined ? undefined : { height: `${freeHeight}px` }"
            data-testid="free-window"
          >
            <FreeList :rows="shownRows" :more="cut ? undefined : t.homepage.plans.free.more" labelled-by="homepage-free" />
          </div>
          <AppButton
            v-if="cut"
            class="plan__show-all"
            variant="text"
            trailing-icon="chevron-down"
            data-testid="free-show-all"
            @click="allShown = true"
          >
            {{ fillBlanks(t.homepage.plans.free.showAll, { count: rows.length }) }}
          </AppButton>
        </article>
        <!-- Free account (ticket 0391): open, its button the way to sign in, on a phone under the name and price; under it
             what the account holds, listed as No account's is under "forever free:". -->
        <article v-if="laterPlansShown" class="plan plan--open" data-testid="plan-free-account">
          <span class="plan__strand" aria-hidden="true">
            <span class="plan__bead" /><span class="plan__thread" /><span class="plan__bead" />
          </span>
          <h3 class="plan__name">{{ t.homepage.plans.tiles[1].name }}</h3>
          <p class="plan__price"><b>{{ t.homepage.plans.tiles[1].price }}</b></p>
          <AppButton class="plan__button" :size="phone ? 'sm' : undefined" data-wrap-ok data-testid="plan-create-account" @click="emit('createAccount')">
            {{ t.homepage.plans.tiles[1].button }}
          </AppButton>
          <div class="plan__account" data-testid="plan-free-account-list">
            <p id="homepage-free-account" class="plan__free-head">{{ t.homepage.plans.free.heading }}</p>
            <FreeList :rows="t.homepage.plans.tiles[1].rows" labelled-by="homepage-free-account" />
          </div>
        </article>
        <article v-for="off in offShown" :key="off.id" class="plan plan--off" aria-disabled="true" :data-testid="`plan-${off.id}`">
          <span class="plan__strand" aria-hidden="true">
            <template v-for="bead in off.tileIndex + 1" :key="bead">
              <span v-if="bead > 1" class="plan__thread" />
              <span class="plan__bead" />
            </template>
          </span>
          <h3 class="plan__name">{{ t.homepage.plans.tiles[off.tileIndex].name }}</h3>
          <p class="plan__price"><b>{{ t.homepage.plans.tiles[off.tileIndex].price }}</b></p>
          <p class="plan__text">{{ t.homepage.plans.tiles[off.tileIndex].text }}</p>
          <AppButton v-if="!phone" class="plan__button" disabled>{{ t.homepage.plans.tiles[off.tileIndex].button }}</AppButton>
          <!-- The stamp: a rubber stamp's two borders and its word, the ink worn by noise where the paper didn't take it; on
               a phone a chip in its place. -->
          <span v-if="phone" class="plan__soon" data-testid="plan-coming-soon">{{ t.homepage.plans.comingSoon }}</span>
          <svg v-else class="plan__stamp" role="img" :aria-label="t.homepage.plans.comingSoon" viewBox="0 0 236 96">
            <filter :id="`coming-soon-ink-${off.id}`" x="-4%" y="-8%" width="108%" height="116%">
              <feTurbulence type="fractalNoise" :baseFrequency="off.frequency" numOctaves="2" :seed="off.seed" result="noise" />
              <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -3 0 0 0 2.15" result="ink" />
              <feComposite in="SourceGraphic" in2="ink" operator="in" />
            </filter>
            <g :filter="`url(#coming-soon-ink-${off.id})`">
              <rect x="4" y="14" width="228" height="68" rx="8" stroke-width="5" />
              <rect x="12" y="22" width="212" height="52" rx="4" stroke-width="1.5" />
              <text x="118" y="58" text-anchor="middle">{{ t.homepage.plans.comingSoon.toLocaleUpperCase(locale) }}</text>
            </g>
          </svg>
        </article>
      </div>
    </template>
  </section>
</template>

<style scoped>
.plans {
  display: flex;
  flex-direction: column;
}

/* A new visitor's Free to use fills the section's room and stands in the middle of its height while it fits, at the top
 * once it is taller, as Welcome and the coffee tile do (ticket 1060). */
.plans--alone {
  flex: 1 0 auto;
  justify-content: center;
  justify-content: safe center;
}

/* The heading on the left and the one reason on the right, wrapping under it where there is no room. */
.plans__head {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-4) var(--space-16);
}

/* A new visitor's heading with its Info button right after it. */
.plans__head--alone {
  align-items: center;
  justify-content: flex-start;
  gap: var(--space-4);
}

.plans__heading {
  margin: 0;
  font: var(--type-serif-heading);
  letter-spacing: var(--tracking-serif-heading);
  color: var(--ink);
}

.plans__why {
  display: flex;
  align-items: center;
  gap: var(--space-8);
  margin: 0;
  font: var(--type-body);
  font-size: var(--plan-why-size);
  line-height: var(--plan-why-line);
  color: var(--muted);
}

/* Under 860 the tiles scroll sideways, one and a bit in view; from there the three side by side, where the longest
 * names fit. The top padding is the room for "you are here". */
.plans__grid {
  display: grid;
  grid-auto-columns: 84%;
  grid-auto-flow: column;
  align-items: start;
  gap: var(--space-12);
  padding-top: var(--space-32);
  padding-bottom: var(--space-2);
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
}

.plans__grid::-webkit-scrollbar {
  display: none;
}

.plans__grid > * {
  scroll-snap-align: start;
}

@container homepage (min-width: 860px) {
  .plans__grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-auto-columns: auto;
    grid-auto-flow: row;
    gap: var(--space-16);
    overflow: visible;
  }
}

.plan {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--space-10);
  box-sizing: border-box;
  min-width: 0;
  padding: var(--space-16) var(--space-20);
  text-align: left;
  background: var(--canvas);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
}

@container homepage (min-width: 1024px) {
  .plan {
    padding: var(--space-20) var(--space-24);
  }
}

.plan--current {
  background: var(--elevated);
  border: 2px solid var(--ink);
  padding: calc(var(--space-16) - 1px) calc(var(--space-20) - 1px);
}

@container homepage (min-width: 1024px) {
  .plan--current {
    padding: calc(var(--space-20) - 1px) calc(var(--space-24) - 1px);
  }
}

/* The hand-written note: decorative, above the tile, only from 860 where there is room for it. */
.plan__here {
  position: absolute;
  top: 0;
  left: 0;
  display: none;
  pointer-events: none;
}

@container homepage (min-width: 860px) {
  .plan__here {
    display: block;
  }
}

.plan__note {
  position: absolute;
  top: -2.125rem;
  left: 1.125rem;
  font: var(--type-note);
  color: var(--accent-strong);
  white-space: nowrap;
  transform: rotate(-4deg);
}

.plan__arrow {
  position: absolute;
  top: -1.5rem;
  left: -1.625rem;
  overflow: visible;
  fill: none;
  stroke: var(--muted);
  stroke-width: 1.25;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.plan__strand {
  display: flex;
  align-items: center;
  gap: var(--space-4);
}

.plan__bead {
  width: 0.625rem;
  height: 0.625rem;
  background: var(--ink);
  border-radius: var(--radius-2xs);
}

.plan__thread {
  width: 0.5rem;
  height: 1px;
  background: var(--line-strong);
}

.plan__name {
  margin: 0;
  font: var(--type-serif-heading);
  font-size: var(--plan-name-size);
  line-height: var(--plan-name-line);
  letter-spacing: var(--tracking-serif-heading);
  color: var(--ink);
}

.plan__price {
  display: flex;
  align-items: baseline;
  gap: var(--space-8);
  margin: 0;
}

.plan__price b {
  font: var(--type-body);
  font-size: var(--plan-price-size);
  font-weight: 600;
  line-height: var(--plan-price-line);
  color: var(--ink);
}

.plan__price span {
  font: var(--type-meta-small);
  color: var(--muted);
  text-transform: lowercase;
}

.plan__text {
  min-height: 2.5rem;
  margin: 0;
  font: var(--type-body);
  color: var(--body);
}

.plan__button {
  width: 100%;
  height: auto;
  min-height: 2.75rem;
  white-space: normal;
}

/* "forever free:" over the list. */
.plan__free-head {
  margin: var(--space-6) 0 0;
  font: var(--type-meta-small);
  color: var(--muted);
  text-transform: lowercase;
}

/* Free account's list: its head and rows, a step apart as No account's are. */
.plan__account {
  display: flex;
  flex-direction: column;
  gap: var(--space-10);
}

/* No window of its own and no scroll bar: the page's scroll sets its height, the rest of the list faded at its foot. */
.plan__free {
  overflow: hidden;
}

.plan__free--fading {
  mask-image: linear-gradient(180deg, var(--ink) calc(100% - var(--free-fade)), transparent);
}

/* Switched off (ticket 0742): a quiet fill, a dashed edge, every word in the subtle grey, the strand grey. */
.plan--off {
  background: var(--surface);
  border: 1px dashed var(--line-strong);
}

.plan--off .plan__name,
.plan--off .plan__price b,
.plan--off .plan__text {
  color: var(--subtle);
}

.plan--off .plan__strand {
  opacity: 0.45;
  filter: grayscale(1);
}

/* The Coming soon stamp, in the accent, each tile at its own tilt. */
.plan__stamp {
  display: block;
  width: var(--coming-soon-width);
  max-width: 100%;
  margin: calc(var(--space-16) + var(--space-2)) auto var(--space-6);
  overflow: visible;
  color: var(--accent-strong);
  opacity: 0.85;
  transform: rotate(var(--coming-soon-tilt));
}

.plan--off .plan__stamp {
  --coming-soon-tilt: -5deg;
}

.plan__stamp g {
  fill: none;
  stroke: currentColor;
}

.plan__stamp text {
  font: 600 26px/1 var(--font-sans);
  letter-spacing: 3px;
  fill: currentColor;
  stroke: none;
}

/* On a phone (ticket 0827): the three stacked, No account first and whole, the room above for "you are here" gone. */
.plans--phone .plans__grid {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: var(--space-12);
  padding: var(--space-14) 0 0;
  overflow: visible;
  scroll-snap-type: none;
}

/* "you are here" a chip after No account's name, in place of the note. */
.plan__here-chip {
  display: inline-block;
  margin-left: var(--space-8);
  padding: var(--space-2) var(--space-8);
  font: var(--type-meta-small);
  color: var(--on-accent);
  vertical-align: middle;
  background: var(--accent);
  border-radius: var(--radius-full);
}

/* Free account and Pro a row each: the name, 24px, over the price; Free account's button under them (ticket 0391), Pro's
   Coming soon chip on the right. */
.plans--phone :is(.plan--off, .plan--open) {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  column-gap: var(--space-12);
  row-gap: var(--space-2);
  align-items: center;
  padding: var(--space-14) var(--space-16);
}

.plans--phone :is(.plan--off, .plan--open) :is(.plan__strand, .plan__text) {
  display: none;
}

.plans--phone :is(.plan--off, .plan--open) .plan__name {
  grid-area: 1 / 1;
  font-size: var(--plan-name-size-phone);
  line-height: var(--plan-name-line-phone);
}

.plans--phone :is(.plan--off, .plan--open) .plan__price {
  grid-area: 2 / 1;
}

.plans--phone .plan--open {
  grid-template-columns: minmax(0, 1fr);
}

.plans--phone .plan--open .plan__button {
  grid-area: 3 / 1;
  justify-self: start;
  width: auto;
  min-height: 0;
  margin-top: var(--space-6);
}

.plans--phone .plan--open .plan__account {
  grid-area: 4 / 1;
  margin-top: var(--space-6);
}

.plan__soon {
  grid-area: 1 / 2 / 3 / 3;
  justify-self: end;
  padding: var(--space-4) var(--space-10);
  font: var(--type-meta-small);
  color: var(--accent-strong);
  white-space: nowrap;
  border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent);
  border-radius: var(--radius-full);
}

/* The narrowest phones have no room for the chip beside the name: it goes under the price. */
@container homepage (max-width: 340px) {
  .plans--phone :is(.plan--off, .plan--open) {
    grid-template-columns: minmax(0, 1fr);
  }

  .plans--phone .plan__soon {
    grid-area: 3 / 1;
    justify-self: start;
    margin-top: var(--space-6);
  }
}

/* Show all {n}: the rest of the list in place, under a hairline. */
.plan__show-all {
  justify-content: space-between;
  width: 100%;
  height: auto;
  margin-top: var(--space-6);
  padding: var(--space-8) 0 0;
  font: var(--type-control);
  color: var(--ink);
  border: 0;
  border-top: 1px solid var(--panel-rule);
  border-radius: 0;
}
</style>
