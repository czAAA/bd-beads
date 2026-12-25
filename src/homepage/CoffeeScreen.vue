<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from '../i18n/useI18n'
import CoffeeAction from './CoffeeAction.vue'
import CoffeeBand from './CoffeeBand.vue'
import CoffeeSheet from './CoffeeSheet.vue'
import GroupedList from './GroupedList.vue'
import WhatsNewFold from './WhatsNewFold.vue'
import { coffeeActs, coffeeRows } from './coffeeCopy'
import type { NotesSource } from '../services/notesFile'
import type { AppUpdates } from '../services/offlineShell'

/** Send feedback only asks for the Feedback sheet; the page opens it. */
const props = defineProps<{
  /** No sheet: the band, then the promises as rows with their lines. */
  phone?: boolean
  /** What's new left open is closed again once the section is turned away. */
  shown?: boolean
  notes?: NotesSource
  /** The first time it is drawn: "Update ready"'s link. */
  whatsNewOpen?: boolean
  updates?: AppUpdates
}>()
const emit = defineEmits<{ feedback: [] }>()

const { t } = useI18n()
/** Not Keyboard shortcuts, as a phone has no keyboard to speak of. */
const phoneRows = computed(() => coffeeRows(t.value).filter((row) => row.id !== 'shortcuts'))
/** Each action's line, its Tooltip on the sheet. */
const acts = computed(() => Object.fromEntries(coffeeActs(t.value).map((act) => [act.id, act.text])))
/** What's new is drawn afresh, closed, each time the screen is turned away. */
const leftTimes = ref(0)
watch(
  () => props.shown,
  (shown) => {
    if (shown === false) leftTimes.value++
  },
)
</script>

<template>
  <div class="coffee-screen" :class="{ 'coffee-screen--phone': phone }" data-testid="homepage-coffee">
    <template v-if="phone">
      <CoffeeBand />
      <GroupedList :rows="phoneRows" testid="homepage-promises" row-testid="homepage-promise">
        <template #action-openSource><CoffeeAction of="openSource" /></template>
        <template #action-sayHello><CoffeeAction of="sayHello" @feedback="emit('feedback')" /></template>
      </GroupedList>
      <WhatsNewFold :key="leftTimes" :notes="notes" :start-open="whatsNewOpen && leftTimes === 0" :updates="updates" />
    </template>
    <CoffeeSheet v-else>
      <WhatsNewFold :key="leftTimes" :notes="notes" :start-open="whatsNewOpen && leftTimes === 0" :updates="updates">
        <template #actions>
          <CoffeeAction of="openSource" :tooltip="acts.openSource" />
          <CoffeeAction of="sayHello" :tooltip="acts.sayHello" @feedback="emit('feedback')" />
        </template>
      </WhatsNewFold>
    </CoffeeSheet>
  </div>
</template>

<style scoped>
.coffee-screen {
  display: flex;
  flex-direction: column;
  gap: var(--space-12);
  width: 100%;
  max-width: 64rem;
  margin: 0 auto;
}

/* In dark the panel, its own edge and the page's ground are one color. */
.coffee-screen--phone :deep(.grouped-list) {
  border-color: var(--line-strong);
}
</style>
