<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from '../i18n/useI18n'
import CoffeeAction from './CoffeeAction.vue'
import CoffeeBand from './CoffeeBand.vue'
import CoffeePromises from './CoffeePromises.vue'
import GroupedList from './GroupedList.vue'
import WhatsNewFold from './WhatsNewFold.vue'
import { coffeeRows } from './coffeeCopy'
import type { NotesSource } from '../services/notesFile'
import type { AppUpdates } from '../services/offlineShell'

/** The Homepage's coffee screen (tickets 0811, 0823, 0880, 0948; Homepage card): the band with its promises, then What's
 * new folded under it; on a phone the promises as a grouped list between them (0827). Send feedback only asks for the
 * Feedback sheet; the page opens it as the Menu's row does. */
const props = defineProps<{
  /** Drawn for a phone: the promises apart from the band, as rows with their lines. */
  phone?: boolean
  /** Whether the Homepage shows this section: What's new left open is closed again once it is turned away. */
  shown?: boolean
  /** Reads What's new's notes file (ticket 1047). */
  notes?: NotesSource
  /** What's new starts unfolded and in view, the first time it is drawn: "Update ready"'s link (ticket 1048). */
  whatsNewOpen?: boolean
  /** What waits for Reload, and Reload itself, for What's new's box (ticket 1049). */
  updates?: AppUpdates
  /** Drawn for a big screen (ticket 1329): the story page beside the grouped list, What's new under both. */
  big?: boolean
}>()
const emit = defineEmits<{ feedback: [] }>()

const { t } = useI18n()
/** The rows a phone lists: not Keyboard shortcuts, as a phone has no keyboard to speak of. */
const phoneRows = computed(() => coffeeRows(t.value).filter((row) => row.id !== 'shortcuts'))
/** Every promise, Keyboard shortcuts in, as the big screen's list draws them. */
const allRows = computed(() => coffeeRows(t.value))
/** How many times the screen was turned away: What's new is drawn afresh, closed, each time. */
const leftTimes = ref(0)
watch(
  () => props.shown,
  (shown) => {
    if (shown === false) leftTimes.value++
  },
)
</script>

<template>
  <div class="coffee-screen" :class="{ 'coffee-screen--big': big }" data-testid="homepage-coffee">
    <div v-if="big" class="coffee-screen__columns">
      <CoffeeBand story />
      <GroupedList class="coffee-screen__list" :rows="allRows" testid="homepage-promises" row-testid="homepage-promise">
        <template #action-openSource><CoffeeAction of="openSource" /></template>
        <template #action-sayHello><CoffeeAction of="sayHello" @feedback="emit('feedback')" /></template>
      </GroupedList>
    </div>
    <CoffeeBand v-else>
      <CoffeePromises v-if="!phone" @feedback="emit('feedback')" />
    </CoffeeBand>
    <GroupedList v-if="phone" :rows="phoneRows" testid="homepage-promises" row-testid="homepage-promise">
      <template #action-openSource><CoffeeAction of="openSource" /></template>
      <template #action-sayHello><CoffeeAction of="sayHello" @feedback="emit('feedback')" /></template>
    </GroupedList>
    <WhatsNewFold :key="leftTimes" :boxed="big" :notes="notes" :start-open="whatsNewOpen && leftTimes === 0" :updates="updates" />
  </div>
</template>

<style scoped>
/* The band, then What's new, 12px apart, at most 60rem wide, centred. */
.coffee-screen {
  display: flex;
  flex-direction: column;
  gap: var(--space-12);
  width: 100%;
  max-width: 60rem;
  margin: 0 auto;
}

/* On a big screen the page's whole height: the columns 5 : 7, 12px apart, What's new 12px under them. */
.coffee-screen--big {
  flex: 1 1 0;
  max-width: none;
  min-height: 0;
  margin: 0;
}

.coffee-screen__columns {
  display: grid;
  flex: 1 1 0;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: var(--space-12);
  min-height: 0;
}

/* The rows share the column's height, so the list ends where the panel does, and scrolls inside itself where it can't fit. */
.coffee-screen__list {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow-y: auto;
}

.coffee-screen__list :deep(.grouped-list__row) {
  flex: 1 0 auto;
}
</style>
