<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { useElementSize } from '../../composables/ui/useElementSize'
import AppTooltip from './AppTooltip.vue'

// One line of text cut with "…" where its room ends (ticket 1343). Cut, it can be focused and its Tooltip holds the whole
// text, on hover and on focus; whole, it has no Tooltip. Attributes land on the text itself.
defineOptions({ inheritAttrs: false })
const props = defineProps<{ text: string }>()

const line = ref<HTMLElement>()
const cut = ref(false)
const { width } = useElementSize(line)
/** Cut when the line holds more than its box shows. */
function measure() {
  cut.value = !!line.value && line.value.scrollWidth > line.value.clientWidth
}
watch([width, () => props.text], () => void nextTick(measure), { flush: 'post' })
</script>

<template>
  <component :is="cut ? AppTooltip : 'span'" class="cut-text" v-bind="cut ? { name: text, announce: false } : {}">
    <span ref="line" v-bind="$attrs" class="cut-text__line" data-user-text :tabindex="cut ? 0 : undefined">{{ text }}</span>
  </component>
</template>

<style scoped>
.cut-text {
  display: block;
  flex: 1 1 auto;
  min-width: 0;
}

.cut-text__line {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
