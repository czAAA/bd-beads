<script setup lang="ts">
import { computed } from 'vue'
import { findBead } from '../domain/beads'
import { useI18n } from '../i18n/useI18n'
import { EXAMPLE_BAND } from './articles/weave-peyote/exampleBand'
import FormulaLine from './FormulaLine.vue'

// How much thread a band takes, for the example band.
const { t, locale } = useI18n()

/** Each bead of the height is two rows. The first pass strings two, each later one weaves one. */
const PASSES = 2 * EXAMPLE_BAND.high - 1
const ENDS_CM = 35
const beadCm = findBead('miyuki/delica/11-0')!.widthMm / 10

const signs = [
  { x: 53, text: '×' },
  { x: 117, text: '×' },
  { x: 189, text: '+' },
  { x: 252, text: '≈' },
]

const terms = computed(() => {
  const number = (value: number) => value.toLocaleString(locale.value)
  const cm = (value: number) => `${number(value)} ${t.value.form.unitCm}`
  return {
    letters: [
      { x: 21, letter: 'P', figure: number(PASSES) },
      { x: 85, letter: 'W', figure: number(EXAMPLE_BAND.wide) },
      { x: 153, letter: 'Bw', figure: cm(beadCm) },
      { x: 221, letter: 'T', figure: cm(ENDS_CM) },
    ],
    result: { x: 310, text: cm(Math.round(PASSES * EXAMPLE_BAND.wide * beadCm + ENDS_CM)) },
  }
})
</script>

<template>
  <FormulaLine :width="350" :signs="signs" v-bind="terms" />
</template>
