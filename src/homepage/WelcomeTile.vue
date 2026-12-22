<script setup lang="ts">
import { computed, ref } from 'vue'
import AppButton from '../components/ui/AppButton.vue'
import AppIcon from '../components/ui/AppIcon.vue'
import { useFittingForm } from '../composables/canvas/useFittingForm'
import { useElementSize } from '../composables/ui/useElementSize'
import { controlAction } from '../composables/shell/controlRegistry'
import { useI18n } from '../i18n/useI18n'
import GroupedList from './GroupedList.vue'
import WelcomeCuff from './WelcomeCuff.vue'
import { welcomeHeading, welcomeLine, welcomePromises } from './welcomeCopy'

// On a phone the bar carries the way in.
const props = defineProps<{
  /** No button, the promises a grouped list. */
  phone?: boolean
  isNew: boolean
  count: number
  /** The cuff weaves by itself only then. */
  shown?: boolean
}>()
const emit = defineEmits<{ makeFirstProject: []; openEditor: []; openSavedProjects: []; startFromStarter: [] }>()

const { t, locale } = useI18n()
const heading = computed(() => welcomeHeading(t.value, locale.value))
const line = computed(() => welcomeLine(t.value, locale.value))
const promises = computed(() => welcomePromises(t.value))
/** The Menu row's action, so Projects library has the same name. */
const savedProjects = controlAction('saved-projects')

const WAY_IN_SIZES = ['2xl', 'xl'] as const

/** Centred, an overflow runs off both ends, so the row's own scroll width would count only half of it. */
function rowWidth(row: HTMLElement | null): number {
  if (!row) return 0
  const children = [...row.children] as HTMLElement[]
  const gap = parseFloat(getComputedStyle(row).columnGap) || 0
  return children.reduce((width, child) => width + child.offsetWidth, 0) + gap * Math.max(0, children.length - 1)
}

/** A size down where both buttons don't fit on one row, wrapping only where neither size fits. */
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
  <section class="welcome" :class="{ 'welcome--phone': phone }" aria-labelledby="homepage-welcome" data-testid="homepage-welcome">
    <!-- A sentence, balanced over as many lines as the width asks: `data-wrap-ok` tells the fit check so. -->
    <!-- The page's one h1: the sections under it are h2s. -->
    <h1 id="homepage-welcome" class="welcome__heading" data-wrap-ok>{{ heading }}</h1>
    <p class="welcome__line">{{ line }}</p>
    <div v-if="!phone" ref="wayIn" class="welcome__way-in" :class="{ 'welcome__way-in--wraps': !wayInFit }">
      <template v-if="isNew">
        <AppButton variant="primary" :size="wayInSize" data-testid="welcome-make-first" @click="emit('makeFirstProject')">
          {{ t.homepage.makeFirstProject }}
        </AppButton>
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
  </section>
</template>

<style scoped>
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

.welcome__line {
  margin: var(--space-8) 0 0;
  font: 400 1rem/1.5rem var(--font-sans);
  color: var(--body);
}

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

/* A phone's section scrolls, so Welcome is only as tall as it is. */
.welcome--phone {
  flex: none;
  padding-top: 0;
}

.welcome__list {
  align-self: stretch;
  margin-top: var(--space-24);
  text-align: start;
}

@container homepage (min-width: 744px) {
  .welcome__heading {
    font-size: var(--welcome-heading-size);
    line-height: 3rem;
  }

  .welcome__promises {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@container homepage (min-width: 1000px) {
  .welcome__promises {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>
