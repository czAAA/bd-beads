<script setup lang="ts">
import { computed } from 'vue'
import type { FrameId } from '../../domain/grid'
import { beadOfLayer, frameById } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import type { Technique } from '../../domain/weave'
import { useI18n } from '../../i18n/useI18n'
import MarginBeadCell from './MarginBeadCell.vue'
import MarginFrameIdentity from './MarginFrameIdentity.vue'
import { frameEstimate, frameSizeWords } from './frameEstimate'

// The title block's facts on a tablet's expanded sheet (MarginSheet card, Expanded on an iPad; ticket 1277): a stack in
// the left rail or one line in the top band, each on a single line cut with "…", its pencil always in it. It only asks.
const props = defineProps<{
  project: Project
  frame: FrameId
  /** One line, in the top band of a wide Frame. */
  line?: boolean
}>()

const emit = defineEmits<{
  rename: [name: string]
  'set-technique': [technique: Technique]
  'set-setting': [id: string, value: number]
  'save-maker-name': [name: string]
  'replace-bead': [beadId: string]
}>()

const { t, locale } = useI18n()
const held = computed(() => frameById(props.project, props.frame))
const bead = computed(() => beadOfLayer(props.project, props.frame).bead)
const size = computed(() => frameSizeWords(t.value, locale.value, props.project, props.frame))
const estimate = computed(() => frameEstimate(t.value, locale.value, props.project, props.frame))
</script>

<template>
  <div v-if="held" class="margin-tablet-facts" :class="{ 'margin-tablet-facts--line': line }" data-testid="margin-tablet-facts">
    <MarginFrameIdentity class="margin-tablet-facts__name" :project="project" :frame="frame" :forms="['all']" :room="Infinity" :only="['name']" capped @rename="emit('rename', $event)" />
    <MarginFrameIdentity class="margin-tablet-facts__technique" :project="project" :frame="frame" :forms="['all']" :room="Infinity" :only="['technique']" capped @set-technique="emit('set-technique', $event)" @set-setting="(id, value) => emit('set-setting', id, value)" />
    <MarginFrameIdentity :project="project" :frame="frame" :forms="['all']" :room="Infinity" :only="['maker']" capped @save-maker-name="emit('save-maker-name', $event)" />
    <span class="margin-tablet-facts__plain" data-testid="margin-size">{{ size }}</span>
    <span v-if="estimate" class="margin-tablet-facts__plain" data-testid="margin-estimate">{{ estimate }}</span>
    <MarginBeadCell v-if="bead" class="margin-tablet-facts__bead" :bead="bead" @pick="emit('replace-bead', $event)" />
  </div>
</template>

<style scoped>
.margin-tablet-facts {
  display: flex;
  flex-direction: column;
  min-width: 0;
  white-space: nowrap;
}

/* A row each across the rail, tall enough that no two chips' hit areas overlap. A chip is as wide as its words need:
 * a row sized by its content would cut them short. */
.margin-tablet-facts > * {
  min-width: 0;
}

.margin-tablet-facts > :deep(.margin-identity),
.margin-tablet-facts__bead {
  min-height: var(--touch-target);
  align-items: center;
}

.margin-tablet-facts__plain {
  overflow: hidden;
  padding-inline: var(--space-8);
  text-overflow: ellipsis;
  font: var(--type-small);
  color: var(--muted);
  line-height: var(--space-24);
}

/* One line, in the top band: every part gives way before one leaves it. */
.margin-tablet-facts--line {
  flex-direction: row;
  align-items: center;
  justify-content: center;
  gap: var(--space-8);
}

/* The names give way: the Technique and the sizes are short and stay whole, the band scrolling past that. */
.margin-tablet-facts--line > * {
  flex: 0 1 auto;
}

.margin-tablet-facts--line > .margin-tablet-facts__technique,
.margin-tablet-facts--line .margin-tablet-facts__plain {
  flex: none;
}

.margin-tablet-facts--line .margin-tablet-facts__plain {
  padding-inline: 0;
}
</style>
