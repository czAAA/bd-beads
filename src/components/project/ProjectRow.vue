<script setup lang="ts">
import { computed } from 'vue'
import { controlAction } from '../../composables/shell/controlRegistry'
import { fillBlanks } from '../../domain/fillBlanks'
import type { Project } from '../../domain/project'
import { MAX_PROJECT_NAME, normalizeProjectName } from '../../domain/projectName'
import { useI18n } from '../../i18n/useI18n'
import AppIcon from '../ui/AppIcon.vue'
import AppMenuItem from '../ui/AppMenuItem.vue'
import AppTooltip from '../ui/AppTooltip.vue'
import IconButton from '../ui/IconButton.vue'
import MenuButton from '../ui/MenuButton.vue'
import EditableLine from './EditableLine.vue'
import PaperTag from './PaperTag.vue'
import ProjectThumbnail from './ProjectThumbnail.vue'

// A Project's row on the library page (ticket 1315; ProjectsLibrary card): the paper tag the full width, with the facts
// that tell Projects apart in columns, and its actions always shown. A sealed Project (ticket 0716) gives no `project`, so
// it is never decoded: no picture, Weave line, pencil or Duplicate.
const props = defineProps<{
  id: string
  name: string
  project?: Project
  /** "Peyote · Miyuki Delica": the Canvas's Technique and Bead. */
  weaveLine?: string
  /** "24 × 14 beads", or a sealed Project's bead count. */
  sizeLine: string
  /** The size as stored on the device, "1.2 MB" (ticket 1319). */
  bytesLine: string
  /** "edited 3 days ago". */
  editedLine: string
  /** The details Tooltip: dates, Pieces, Frames and maker. */
  tip: string
  /** The Linked file's name, when the Project has one. */
  linkedFile?: string
  /** A layer is over the Fill cap (ticket 1317): a quiet `warning` after the name, its Tooltip saying what to do. */
  huge?: boolean
  /** Open in the editor here, or open here but drawn in another tab: two channels apart from hover (edge and fill, label). */
  state?: 'editor' | 'another-tab'
  /** The delete button's accessible name. */
  removeLabel: string
  /** Select mode (ticket 1320): a box at the left edge, a press ticks the row, and the row's own actions are away. */
  selecting?: boolean
  ticked?: boolean
}>()
const emit = defineEmits<{
  select: []
  remove: []
  saveFile: []
  duplicate: []
  rename: [name: string]
  toggle: []
}>()

const { t } = useI18n()
const rename = controlAction('rename-project')
const save = controlAction('save-project-file')
const duplicate = controlAction('duplicate-project')
const remove = controlAction('delete-project')
const kind = computed(() =>
  props.state === 'editor'
    ? t.value.projects.projectInEditorKind
    : props.state === 'another-tab'
      ? t.value.projects.projectInTabKind
      : t.value.projects.projectKind,
)
const pressLabel = computed(() => [props.name, props.weaveLine, props.sizeLine, props.editedLine, props.bytesLine].filter(Boolean).join(' '))
</script>

<template>
  <div class="project-row" :class="{ 'project-row--editor': state === 'editor' && !selecting }" data-testid="project-row">
    <PaperTag
      class="project-row__tag"
      :label="pressLabel"
      :press-testid="`select-project-${id}`"
      :active="selecting ? ticked : state === 'editor'"
      @press="selecting ? emit('toggle') : emit('select')"
    >
      <span v-if="selecting" class="project-row__box" :class="{ 'project-row__box--ticked': ticked }" aria-hidden="true" data-testid="project-box">
        <AppIcon v-if="ticked" name="check" :size="16" />
      </span>
      <span class="project-row__well" aria-hidden="true">
        <ProjectThumbnail v-if="project" :project="project" well />
        <span v-else class="project-row__sealed" data-testid="project-sealed"><AppIcon name="library" :size="16" /></span>
      </span>
      <div class="project-row__body">
        <div class="project-row__main">
          <span class="project-row__kind" :class="{ 'project-row__kind--editor': state === 'editor' }" data-testid="project-kind">{{ kind }}</span>
          <span class="project-row__title">
            <EditableLine
              v-if="project && !selecting"
              class="project-row__name"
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
            <span v-else class="project-row__name project-row__sealed-name" data-user-text>{{ name }}</span>
            <AppTooltip v-if="linkedFile" :name="fillBlanks(t.projects.linkedFile, { file: linkedFile })" :announce="false">
              <span class="project-row__linked" role="img" :aria-label="fillBlanks(t.projects.linkedFile, { file: linkedFile })" data-testid="project-linked"
                ><AppIcon name="link" :size="14"
              /></span>
            </AppTooltip>
            <AppTooltip v-if="huge" :name="t.projects.hugeLayerBody" :announce="false">
              <span class="project-row__huge" role="img" :aria-label="t.projects.hugeLayerBody" data-testid="project-huge"
                ><AppIcon name="warning" :size="14"
              /></span>
            </AppTooltip>
          </span>
          <span v-if="weaveLine" class="project-row__line" data-testid="project-weave">{{ weaveLine }}</span>
        </div>
        <AppTooltip :name="tip" :announce="false">
          <span class="project-row__facts">
            <span class="project-row__line project-row__size" data-testid="project-size-line">{{ sizeLine }}</span>
            <span class="project-row__line project-row__edited" data-testid="project-edited">{{ editedLine }}</span>
            <span class="project-row__line project-row__bytes" data-testid="project-bytes">{{ bytesLine }}</span>
          </span>
        </AppTooltip>
        <span v-if="!selecting" class="project-row__actions">
          <IconButton
            variant="plain"
            :icon="save.icon ?? 'save'"
            :label="`${t.panels.project.saveFile}: ${name}`"
            tooltip
            :data-testid="`save-project-file-${id}`"
            @click="emit('saveFile')"
          />
          <IconButton
            v-if="project"
            variant="plain"
            :icon="duplicate.icon ?? 'copy'"
            :label="`${duplicate.name(t)}: ${name}`"
            tooltip
            :data-testid="`duplicate-project-${id}`"
            @click="emit('duplicate')"
          />
          <IconButton
            class="project-row__delete"
            variant="plain"
            :icon="remove.icon"
            :label="removeLabel"
            tooltip
            :data-testid="`remove-project-${id}`"
            @click="emit('remove')"
          />
          <MenuButton icon="more" icon-only variant="plain" :label="`${t.contextBar.moreLabel}: ${name}`" align="end" :data-testid="`project-more-${id}`">
            <AppMenuItem icon="save" :data-testid="`more-save-${id}`" @select="emit('saveFile')">{{ t.panels.project.saveFile }}</AppMenuItem>
            <AppMenuItem v-if="project" :icon="duplicate.icon ?? 'copy'" :data-testid="`more-duplicate-${id}`" @select="emit('duplicate')">{{
              duplicate.name(t)
            }}</AppMenuItem>
            <AppMenuItem class="project-row__delete" :icon="remove.icon" :data-testid="`more-remove-${id}`" @select="emit('remove')">{{
              remove.name(t)
            }}</AppMenuItem>
          </MenuButton>
        </span>
      </div>
    </PaperTag>
  </div>
</template>

<style scoped>
/* The lift's shadow is a filter on this wrapper, which follows the tag's cut corner (its clip-path would cut a box-shadow);
   no colour changes (ProjectsLibrary card). */
.project-row {
  transition:
    transform var(--duration-fast) var(--ease-out),
    filter var(--duration-fast) var(--ease-out);
}

@media (hover: hover) {
  .project-row:hover {
    transform: translateY(var(--library-row-lift));
    filter: var(--elevation-float-filter);
  }
}

@media (prefers-reduced-motion: reduce) {
  .project-row {
    transition: none;
  }
}

.project-row__tag {
  min-height: var(--library-row-min-height);
  padding: var(--space-6) calc(var(--space-20) + var(--paper-tag-cut)) var(--space-6) var(--space-8);
  gap: var(--space-12);
}

/* Select mode's box (ProjectsLibrary card): 24px, `accent` with a check once ticked. */
.project-row__box {
  display: grid;
  flex: none;
  place-items: center;
  box-sizing: border-box;
  width: var(--space-24);
  height: var(--space-24);
  color: var(--on-accent);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  pointer-events: none;
}

.project-row__box--ticked {
  background: var(--accent);
  border-color: var(--accent);
}

/* The open Project's fill: `elevated` tinted with the accent, always shown. Doubled to win over the tag's own fill. */
.project-row--editor .project-row__tag.project-row__tag {
  background: color-mix(in srgb, var(--accent) var(--library-row-tint), var(--elevated));
}

/* Hover lifts and never changes a colour, so the tag's own hover fill is off. */
.project-row__tag :deep(.paper-tag__press:hover) {
  background: none;
}

.project-row__well {
  display: grid;
  flex: none;
  place-items: center;
  width: var(--library-row-picture-width);
  height: var(--library-row-picture-height);
  overflow: hidden;
  background: var(--board);
  border-radius: var(--radius-sm);
  pointer-events: none;
}

.project-row__sealed {
  color: var(--muted);
}

/* Above the tag's own button, but only its controls take presses. */
.project-row__body {
  position: relative;
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-4) var(--space-12);
  min-width: 0;
  pointer-events: none;
}

.project-row__body :deep(:is(button, input, form, .app-tooltip)) {
  pointer-events: auto;
}

.project-row__main {
  display: flex;
  flex: 1 1 var(--library-row-main-width);
  flex-direction: column;
  min-width: 0;
}

.project-row__kind,
.project-row__line {
  font: var(--type-meta-small);
  color: var(--muted);
}

.project-row__kind {
  font: var(--type-meta-tiny);
}

.project-row__kind--editor {
  color: var(--accent-strong);
}

.project-row__title {
  display: flex;
  align-items: center;
  gap: var(--space-6);
  min-width: 0;
}

.project-row__name {
  min-width: 0;
  min-height: 0;
}

.project-row__sealed-name {
  overflow: hidden;
  font: var(--type-title);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.project-row--editor .project-row__sealed-name,
.project-row--editor .project-row__name :deep(.editable-line__value) {
  color: var(--accent-strong);
}

.project-row__linked {
  display: inline-flex;
  color: var(--muted);
}

.project-row__huge {
  display: inline-flex;
  color: var(--warning);
}

.project-row__facts {
  display: flex;
  flex: none;
  gap: var(--space-16);
}

.project-row__size {
  min-width: var(--library-row-size-width);
}

.project-row__bytes {
  min-width: var(--library-row-bytes-width);
  text-align: right;
}

.project-row__actions {
  display: flex;
  flex: none;
  gap: var(--space-12);
  margin-left: auto;
}

.project-row__delete {
  color: var(--danger);
}

/* Narrow pages: a smaller picture, and the facts stack. */
@media (max-width: 47.99rem) {
  .project-row__well {
    width: var(--library-row-picture-narrow-width);
    height: var(--library-row-picture-narrow-height);
  }

  .project-row__facts {
    flex-direction: column;
    gap: 0;
  }

  .project-row__bytes {
    min-width: 0;
    text-align: left;
  }
}
</style>
