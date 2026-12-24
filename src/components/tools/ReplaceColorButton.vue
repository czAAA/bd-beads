<script setup lang="ts">
import { computed } from 'vue'
import { controlAction, type ControlDeps } from '../../composables/shell/controlRegistry'
import AppIcon from '../ui/AppIcon.vue'
import IconButton from '../ui/IconButton.vue'

/** The Selection bar's own: the icon, then the Selection's colors as rounds. */
const props = defineProps<{
  /** Most used first. */
  colors: readonly string[]
  /** The strip it opened is open. */
  open: boolean
  deps: ControlDeps
  iconSize: 16 | 18
  /** Off until the bar takes a press. */
  armed: boolean
}>()
const emit = defineEmits<{ press: [] }>()

const MOST_ROUNDS = 3
const action = controlAction('replace-color')
const rounds = computed(() => props.colors.slice(0, MOST_ROUNDS))
const more = computed(() => props.colors.length - rounds.value.length)

/** Safari gives a clicked button no focus, and the strip gives focus back to what had it. */
function press(event: MouseEvent) {
  ;(event.currentTarget as HTMLElement).focus()
  emit('press')
}
</script>

<template>
  <IconButton class="context-bar__button replace-color-button" :action="action" :deps="deps" :disabled="armed ? undefined : true" :aria-expanded="open" data-testid="context-bar-replace-color" @click="press">
    <AppIcon name="replace-color" :size="iconSize" />
    <span v-if="rounds.length" class="replace-color-button__rounds" aria-hidden="true">
      <span v-for="hex in rounds" :key="hex" class="replace-color-button__round" :style="{ backgroundColor: hex }" data-testid="context-bar-replace-round" />
    </span>
    <span v-if="more > 0" class="replace-color-button__more" aria-hidden="true" data-testid="context-bar-replace-more">+{{ more }}</span>
  </IconButton>
</template>

<style scoped>
.replace-color-button__rounds {
  display: flex;
}

.replace-color-button__round {
  box-sizing: border-box;
  width: var(--selbar-round);
  height: var(--selbar-round);
  border: 1px solid color-mix(in srgb, var(--canvas) 40%, transparent);
  border-radius: var(--radius-full);
  outline: var(--selbar-round-ring) solid var(--ink);
}

.replace-color-button__round + .replace-color-button__round {
  margin-left: calc(-1 * var(--space-4));
}

.replace-color-button__more {
  font: var(--type-meta-small);
}

.replace-color-button[aria-expanded='true'] .replace-color-button__round {
  border-color: color-mix(in srgb, var(--ink) 40%, transparent);
  outline-color: var(--canvas);
}
</style>
