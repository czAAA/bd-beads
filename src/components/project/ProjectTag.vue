<script setup lang="ts">
import { computed } from 'vue'
import { controlAction } from '../../composables/shell/controlRegistry'
import { fillBlanks } from '../../domain/fillBlanks'
import type { Project } from '../../domain/project'
import { MAX_PROJECT_NAME, normalizeProjectName } from '../../domain/projectName'
import { useI18n } from '../../i18n/useI18n'
import AppIcon from '../ui/AppIcon.vue'
import AppTooltip from '../ui/AppTooltip.vue'
import IconButton from '../ui/IconButton.vue'
import EditableLine from './EditableLine.vue'
import PaperTag from './PaperTag.vue'
import ProjectThumbnail from './ProjectThumbnail.vue'

// A Project's tag in the library (spec 1284; Shelf card): the bigger paper tag, with a picture well and a "project"
// label. A sealed Project (ticket 0716) gives no `project`, so it is never decoded: no picture, Weave line or pencil.
const props = defineProps<{
  id: string
  name: string
  project?: Project
  /** "Peyote · Miyuki Delica": the Canvas's Technique and Bead. */
  weaveLine?: string
  /** The size, last save and maker. */
  line: string
  /** What the line's Tooltip says: the Pieces, or a sealed Project's dates. */
  tip: string
  /** The delete button's accessible name. */
  removeLabel: string
  active?: boolean
}>()
const emit = defineEmits<{ select: []; remove: []; saveFile: []; rename: [name: string] }>()

const { t } = useI18n()
const rename = controlAction('rename-project')
const remove = controlAction('delete-project')
const kind = computed(() => (props.active ? t.value.projects.projectOpenKind : t.value.projects.projectKind))
const pressLabel = computed(() => [props.name, props.weaveLine, props.line].filter(Boolean).join(' '))
</script>

<template>
  <PaperTag class="project-tag" :class="{ 'project-tag--active': active }" :label="pressLabel" :press-testid="`select-project-${id}`" :active="active" @press="emit('select')">
    <span class="project-tag__well" aria-hidden="true">
      <ProjectThumbnail v-if="project" :project="project" well />
      <span v-else class="project-tag__sealed" data-testid="project-sealed"><AppIcon name="library" :size="16" /></span>
    </span>
    <div class="project-tag__facts">
      <span class="project-tag__kind">{{ kind }}</span>
      <EditableLine
        v-if="project"
        class="project-tag__name"
        unlabelled
        :label="t.panels.project.nameLabel"
        :value="name"
        :edit-label="fillBlanks(t.panels.project.rename, { name })"
        :edit-tooltip="rename.body?.(t)"
        :placeholder="t.fields.projectName"
        :maxlength="MAX_PROJECT_NAME"
        :required-message="t.panels.project.nameRequired"
        :normalize="normalizeProjectName"
        :testid="`rename-project-${id}`"
        @save="emit('rename', $event)"
      />
      <span v-else class="project-tag__name project-tag__sealed-name" data-user-text>{{ name }}</span>
      <span v-if="weaveLine" class="project-tag__line" data-testid="project-weave">{{ weaveLine }}</span>
      <span class="project-tag__foot">
        <AppTooltip :name="tip" :announce="false">
          <span class="project-tag__line" data-testid="project-line">{{ line }}</span>
        </AppTooltip>
        <span class="project-tag__actions">
          <IconButton variant="plain" icon="save" :label="`${t.panels.project.saveFile}: ${name}`" tooltip :data-testid="`save-project-file-${id}`" @click="emit('saveFile')" />
          <IconButton class="project-tag__delete" variant="plain" :icon="remove.icon" :label="removeLabel" tooltip :data-testid="`remove-project-${id}`" @click="emit('remove')" />
        </span>
      </span>
    </div>
  </PaperTag>
</template>

<style scoped>
.project-tag {
  gap: var(--space-12);
  min-height: var(--project-tag-min-height);
  padding: var(--space-4) var(--space-8);
}

.project-tag__well {
  display: grid;
  flex: none;
  place-items: center;
  width: var(--project-tag-picture-width);
  height: var(--project-tag-picture-height);
  overflow: hidden;
  background: var(--board);
  border-radius: var(--radius-sm);
  pointer-events: none;
}

.project-tag__sealed {
  color: var(--muted);
}

/* Above the tag's own button, but only its controls take presses. */
.project-tag__facts {
  position: relative;
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
  pointer-events: none;
}

.project-tag__facts :deep(:is(button, input, form, .app-tooltip)) {
  pointer-events: auto;
}

.project-tag__kind {
  font: var(--type-meta-tiny);
  color: var(--muted);
}

/* Clear of the hole. */
.project-tag__name {
  min-height: 0;
  padding-right: var(--paper-tag-cut);
}

.project-tag__sealed-name {
  overflow: hidden;
  font: var(--type-title);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.project-tag--active :is(.project-tag__kind, .project-tag__sealed-name),
.project-tag--active .project-tag__name :deep(.editable-line__value) {
  color: var(--accent-strong);
}

.project-tag__line {
  font: var(--type-meta-small);
  color: var(--muted);
}

.project-tag__foot {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--space-4);
}

.project-tag__foot > :deep(.app-tooltip) {
  min-width: 0;
}

.project-tag__actions {
  display: flex;
  flex: none;
}

.project-tag__foot :deep(button.project-tag__delete) {
  color: var(--danger);
}
</style>
