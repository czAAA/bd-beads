<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from '../../i18n/useI18n'
import ConvertBackgroundSection from './ConvertBackgroundSection.vue'

// Step 4's panel (ticket 1353): the background's settings, the ones the Background step of ticket 1355 replaces.
const { t } = useI18n()
const words = computed(() => t.value.convertImage.wizard)
</script>

<template>
  <section class="convert-step__section" :aria-label="words.removeBackground">
    <ConvertBackgroundSection />
  </section>
</template>
