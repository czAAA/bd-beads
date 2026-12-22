<script setup lang="ts">
import type { ReleaseNoteKind } from '../../domain/notesFile'
import { useI18n } from '../../i18n/useI18n'

defineProps<{ kind: ReleaseNoteKind }>()
const { t } = useI18n()
</script>

<template>
  <span class="kind-label" :class="`kind-label--${kind}`" data-testid="kind-label" :data-kind="kind">{{ t.releaseNoteKinds[kind] }}</span>
</template>

<style scoped>
/* High contrast draws a 1px edge in the kind's color in place of the fill. */
.kind-label {
  display: inline-block;
  box-sizing: border-box;
  padding: var(--space-2) var(--space-8);
  font: var(--type-meta-small);
  text-transform: lowercase;
  white-space: nowrap;
  color: var(--kind);
  background: color-mix(in srgb, var(--kind) var(--kind-label-tint), transparent);
  border-radius: var(--radius-full);
  box-shadow: inset 0 0 0 var(--kind-label-edge) var(--kind);
}

.kind-label--new {
  --kind: var(--kind-new);
}

.kind-label--changed {
  --kind: var(--kind-changed);
}

.kind-label--fixed {
  --kind: var(--kind-fixed);
}
</style>
