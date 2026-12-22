<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { useElementSize } from '../../composables/ui/useElementSize'
import AppTooltip from './AppTooltip.vue'

// Focusable and with a Tooltip of the whole text only while it is cut. Attributes land on the text itself.
defineOptions({ inheritAttrs: false })
const props = defineProps<{ text: string }>()

const line = ref<HTMLElement>()
const cut = ref(false)
const { width } = useElementSize(line)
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
