<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from '../../i18n/useI18n'
import ConvertPictureSection from './ConvertPictureSection.vue'

// Step 2's panel (ConvertImage card D1, tickets 1353, 1361): the picture with Replace. The crop itself is the handles
// on the picture; Turn 90° and Flip are on the floating bar.
const emit = defineEmits<{ paste: [] }>()
const { t } = useI18n()
const words = computed(() => t.value.convertImage.wizard)

/** The drop zone's button that had focus is gone once the picture lands: focus goes to the panel's first control
 * (ticket 0939), unless it is already somewhere else. */
const sectionEl = ref<HTMLElement>()
onMounted(() => {
  if (document.activeElement === null || document.activeElement === document.body) sectionEl.value?.querySelector<HTMLElement>('button:not(.icon-btn--info)')?.focus({ preventScroll: true })
})
</script>

<template>
  <section ref="sectionEl" class="convert-step__section" :aria-label="words.pictureLabel">
    <ConvertPictureSection @paste="emit('paste')" />
  </section>
</template>
