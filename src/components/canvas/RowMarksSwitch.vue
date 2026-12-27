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

const action = computed(() => controlAction(props.id))
const deps = computed(() => controlDeps({ activeProject: () => props.project, frame: () => props.frame }))
const on = computed(() => (props.id === 'bead-order' ? beadOrderOn : colorCountsOn)(props.project, props.frame))
const set = (value: boolean) => (props.id === 'bead-order' ? props.actions.setBeadOrder(value) : props.actions.setColorCounts(value))
</script>

<template>
  <AppSwitch :model-value="on" :action="action" :deps="deps" :data-testid="id" @update:model-value="set" />
</template>
