<script setup lang="ts">
import { computed } from 'vue'
import { controlAction, controlDeps } from '../../composables/shell/controlRegistry'
import type { FrameId } from '../../domain/grid'
import { colorCountsOn } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import AppSwitch from '../ui/AppSwitch.vue'
import type { FrameActions } from './frameActions'

const props = defineProps<{
  project: Project
  frame: FrameId
  actions: Pick<FrameActions, 'setColorCounts'>
}>()

const action = controlAction('color-counts')
const deps = computed(() => controlDeps({ activeProject: () => props.project, frame: () => props.frame }))
</script>

<template>
  <AppSwitch :model-value="colorCountsOn(project, frame)" :action="action" :deps="deps" data-testid="color-counts" @update:model-value="actions.setColorCounts" />
</template>
