<script setup lang="ts">
import { computed, ref } from 'vue'
import AppButton from '../components/ui/AppButton.vue'
import AppIcon from '../components/ui/AppIcon.vue'
import { useFittingForm } from '../composables/canvas/useFittingForm'
import { useElementSize } from '../composables/ui/useElementSize'
import { controlAction } from '../composables/shell/controlRegistry'
import { useI18n } from '../i18n/useI18n'
import type { NotesSource } from '../services/notesFile'
import type { AppUpdates } from '../services/offlineShell'
import GroupedList from './GroupedList.vue'
import WelcomeCuff from './WelcomeCuff.vue'
import WhatsNewFold from './WhatsNewFold.vue'
import { welcomeHeading, welcomeLine, welcomePromises } from './welcomeCopy'

// Welcome (Homepage card, tickets 0830, 1157, 1325, 1329): the heading, its line, the way in (two `2xl` buttons), the
// cuff woven with Row progress as big as the room left gives it, and four promises. A phone's bar carries the way in
// and the promises are a grouped list; a big screen has it the left half, What's new open beside it.
const props = defineProps<{
  /** Drawn for a phone: no button, the promises a grouped list. */
  phone?: boolean
  /** No Projects saved: the way in is Make your first Project. */
  isNew: boolean
  /** The Projects saved, which Projects library shows. */
  count: number
  /** Whether Welcome is the section shown: the cuff weaves by itself only then. */
  shown?: boolean
  /** Drawn for a big screen (ticket 1329): in a panel on the left, What's new open beside it. */
  big?: boolean
  /** Reads What's new's notes file, which beside Welcome is read as Welcome is drawn. */
  notes?: NotesSource
  /** What waits for Reload, and Reload itself, for What's new's box. */
  updates?: AppUpdates
}>()
const emit = defineEmits<{ makeFirstProject: []; openEditor: []; openSavedProjects: []; startFromStarter: [] }>()

const { t, locale } = useI18n()
const heading = computed(() => welcomeHeading(t.value, locale.value))
const line = computed(() => welcomeLine(t.value, locale.value))
const promises = computed(() => welcomePromises(t.value))
/** The Menu row's action, whose name Projects library shows with the count, as the strip's does (ticket 0716). */
const savedProjects = controlAction('saved-projects')

const WAY_IN_SIZES = ['2xl', 'xl'] as const

/** How wide a row's children stand with the gaps between them; centred, an overflow runs off both ends, so the row's
 * own scroll width would count only half of it. */
function rowWidth(row: HTMLElement | null): number {
  if (!row) return 0
  const children = [...row.children] as HTMLElement[]
  const gap = parseFloat(getComputedStyle(row).columnGap) || 0
  return children.reduce((width, child) => width + child.offsetWidth, 0) + gap * Math.max(0, children.length - 1)
}

/** The way in at twice `lg` where both buttons fit on one row, a size down where they don't (a longer language, a
 * narrower screen), and wrapping only where neither fits (ticket 1130). */
const wayIn = ref<HTMLElement | null>(null)
const { width: wayInRoom } = useElementSize(wayIn)
const wayInFit = useFittingForm({
  forms: () => WAY_IN_SIZES,
  room: () => wayInRoom.value,
  measure: () => rowWidth(wayIn.value),
  observed: () => [...(wayIn.value?.children ?? [])],
  labels: () => `${locale.value} ${props.isNew} ${props.count}`,
})
/** Neither size fitting, the smaller one wraps. */
const wayInSize = computed(() => wayInFit.value ?? 'xl')
</script>

<template>
  <!-- Named by its own heading, as What's inside names its own. -->
  <section class="welcome" :class="{ 'welcome--phone': phone, 'welcome--big': big }" aria-labelledby="homepage-welcome" data-testid="homepage-welcome">
    <div class="welcome__main">
    <!-- A sentence, balanced over as many lines as the width asks: `data-wrap-ok` tells the fit check so. -->
    <!-- The page's one h1 (ticket 0995): the sections under it are h2s. -->
    <h1 id="homepage-welcome" class="welcome__heading" data-wrap-ok>{{ heading }}</h1>
    <p class="welcome__line">{{ line }}</p>
    <!-- The way in, twice the `lg` size: two buttons, so a new visitor's second is Start from a ready design. -->
    <div v-if="!phone" ref="wayIn" class="welcome__way-in" :class="{ 'welcome__way-in--wraps': !wayInFit }">
      <template v-if="isNew">
        <AppButton variant="primary" :size="wayInSize" data-testid="welcome-make-first" @click="emit('makeFirstProject')">
          {{ t.homepage.makeFirstProject }}
        </AppButton>
        <!-- The first Project, made at once, open on the Project panel's Starter gallery (ticket 0953). -->
        <AppButton :size="wayInSize" icon="frame" data-testid="welcome-start-from-starter" @click="emit('startFromStarter')">
          {{ t.homepage.welcome.startFromStarter }}
        </AppButton>
      </template>
      <template v-else>
        <AppButton variant="primary" :size="wayInSize" data-testid="welcome-open-editor" @click="emit('openEditor')">
          {{ t.homepage.openEditor }}
        </AppButton>
        <AppButton :size="wayInSize" :action="savedProjects" data-testid="welcome-saved-projects" @click="emit('openSavedProjects')">
          {{ savedProjects.name(t) }} · {{ count }}
        </AppButton>
      </template>
    </div>
    <WelcomeCuff class="welcome__cuff" :shown="shown" />
    <!-- The promises: an icon, a name and its line each, nothing to press. -->
    <ul v-if="!phone" class="welcome__promises" data-testid="welcome-promises">
      <li v-for="promise in promises" :key="promise.id" class="welcome__promise" :data-testid="`welcome-promise-${promise.id}`">
        <AppIcon class="welcome__promise-icon" :name="promise.icon" :size="18" />
        <span class="welcome__promise-words">
          <span class="welcome__promise-name">{{ promise.name }}</span>
          <!-- The stop keeps a screen reader from running the name into its line. -->
          <span class="welcome__stop">. </span>
          <span class="welcome__promise-line">{{ promise.text }}</span>
        </span>
      </li>
    </ul>
    <GroupedList v-if="phone" class="welcome__list" :rows="promises" testid="welcome-promises" row-testid="welcome-promise" />
    </div>
    <WhatsNewFold v-if="big" beside :notes="notes" :updates="updates" />
  </section>
</template>

<style scoped>
/* Straight on the page, the box's whole width: the heading, its line and the way in on top, the promises at the foot,
 * and the cuff as big as the room between them gives it. */
.welcome {
  container: welcome / inline-size;
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  padding-top: var(--space-24);
  text-align: center;
}

.welcome__heading {
  margin: 0;
  font: var(--type-serif-heading);
  letter-spacing: var(--tracking-serif-heading);
  color: var(--ink);
  text-wrap: balance;
}

/* Inter 16 on 24. */
.welcome__line {
  margin: var(--space-8) 0 0;
  font: 400 1rem/1.5rem var(--font-sans);
  color: var(--body);
}

/* Only on a big screen is the wrapper a box of its own. */
.welcome__main {
  display: contents;
}

/* The two big buttons 16px apart on one row, as wide as they need: a row too wide steps them a size down, and only
   where neither size fits do they take a row each. */
.welcome__way-in {
  display: flex;
  gap: var(--space-16);
  justify-content: center;
  width: 100%;
  margin-top: var(--space-24);
}

.welcome__way-in > * {
  flex: none;
}

.welcome__way-in--wraps {
  flex-wrap: wrap;
}

.welcome__cuff {
  margin-top: var(--space-24);
}

/* The page's width under a hairline: one under another, two by two from 744, four across from 1000, 24px apart. */
.welcome__promises {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-12) var(--space-24);
  align-self: stretch;
  margin: var(--space-24) 0 0;
  padding: var(--space-20) 0 0;
  text-align: left;
  list-style: none;
  border-top: 1px solid var(--panel-rule);
}

.welcome__promise {
  position: relative;
  display: flex;
  gap: var(--space-10);
  align-items: flex-start;
  min-width: 0;
}

.welcome__promise-icon {
  flex: none;
  color: var(--accent-strong);
}

.welcome__promise-words {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
}

.welcome__promise-name {
  font: var(--type-control);
  color: var(--ink);
}

.welcome__promise-line {
  font: var(--type-inside-line);
  color: var(--body);
}

.welcome__stop {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

/* A phone's section scrolls, so Welcome is only as tall as it is, the cuff its whole width. */
.welcome--phone {
  flex: none;
  padding-top: 0;
}

.welcome__list {
  align-self: stretch;
  margin-top: var(--space-24);
  text-align: start;
}

/* On a big screen (ticket 1329): two equal halves 12px apart, the section's whole height. The left is the coffee band's
   panel, its words left-aligned; the cuff takes what room is left and gives way before any text does. */
.welcome--big {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-template-rows: minmax(0, 1fr);
  flex: 1 1 0;
  gap: var(--space-12);
  align-items: stretch;
  min-height: 0;
  padding-top: 0;
  text-align: start;
}

.welcome--big .welcome__main {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;
  min-height: 0;
  padding: var(--space-32);
  background: var(--panel);
  border: 1px solid var(--panel-line);
  border-radius: var(--radius-lg);
}

.welcome--big .welcome__heading {
  font-size: var(--coffee-story-title-size);
  line-height: 1.05;
}

.welcome--big .welcome__way-in {
  justify-content: flex-start;
}

.welcome--big .welcome__cuff {
  flex: 1 1 0;
  justify-content: flex-start;
  min-height: 0;
}

.welcome--big .welcome__promises {
  flex: none;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

/* From 744px: the heading 44 on 48, the promises two by two. */
@container homepage (min-width: 744px) {
  .welcome__heading {
    font-size: var(--welcome-heading-size);
    line-height: 3rem;
  }

  .welcome__promises {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* From 1000px: the promises four across. */
@container homepage (min-width: 1000px) {
  .welcome__promises {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>
