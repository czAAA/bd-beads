<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from '../i18n/useI18n'
import FormulaLine from './FormulaLine.vue'

// How long to weave a band that a clasp closes, for a 16 cm wrist.
const { t, locale } = useI18n()

const [WRIST, EASE, CLASP] = [16, 1.5, 1]

const signs = [
  { x: 60, text: '+' },
  { x: 136, text: '−' },
  { x: 206, text: '=' },
]

const terms = computed(() => {
  const cm = (value: number) => `${value.toLocaleString(locale.value)} ${t.value.form.unitCm}`
  return {
    letters: [
      { x: 24, letter: 'W', figure: cm(WRIST) },
      { x: 98, letter: 'E', figure: cm(EASE) },
      { x: 172, letter: 'C', figure: cm(CLASP) },
    ],
    result: { x: 276, text: cm(WRIST + EASE - CLASP) },
  }
})
</script>

<template>
  <FormulaLine :width="324" :signs="signs" v-bind="terms" />
</template>
