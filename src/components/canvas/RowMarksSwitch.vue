<script setup lang="ts">
import { computed } from 'vue'
import { controlAction, controlDeps } from '../../composables/shell/controlRegistry'
import type { FrameId } from '../../domain/grid'
import { beadOrderOn, colorCountsOn } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import AppSwitch from '../ui/AppSwitch.vue'
import type { FrameActions } from './frameActions'

const props = defineProps<{
  id: 'color-counts' | 'bead-order'
  project: Project
  frame: FrameId
  actions: Pick<FrameActions, 'setColorCounts' | 'setBeadOrder'>
}>()

const SWITCHES = {
  'color-counts': { isOn: colorCountsOn, set: 'setColorCounts' },
  'bead-order': { isOn: beadOrderOn, set: 'setBeadOrder' },
} as const

const action = computed(() => controlAction(props.id))
const deps = computed(() => controlDeps({ activeProject: () => props.project, frame: () => props.frame }))
</script>

<template>
  <AppSwitch :model-value="SWITCHES[id].isOn(project, frame)" :action="action" :deps="deps" :data-testid="id" @update:model-value="actions[SWITCHES[id].set]" />
</template>
