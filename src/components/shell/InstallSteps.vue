<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from '../../i18n/useI18n'
import AppButton from '../ui/AppButton.vue'
import AppIcon from '../ui/AppIcon.vue'

// Install app, Menu's Subpanel where the browser can't be asked (ticket 1385; MenuPanel card): two numbered steps with
// Apple's own marks, then what the Installed app starts with, and Export library to take the Projects out first.
const props = defineProps<{
  /** Whose steps: iPhone and iPad's, or Safari's on a Mac. */
  way: 'ios' | 'mac'
  /** There is nothing to export, or the library isn't read yet. */
  nothingToExport?: boolean
}>()
const emit = defineEmits<{ 'export-library': [] }>()

const { t } = useI18n()
const steps = computed(() => {
  const { install } = t.value.panels
  return props.way === 'ios'
    ? [
        { icon: 'apple-share' as const, text: install.iosShare },
        { icon: 'add-to-home' as const, text: install.iosAdd },
      ]
    : [
        { icon: undefined, text: install.macFile },
        { icon: 'add-to-dock' as const, text: install.macAdd },
      ]
})
</script>

<template>
  <div class="install-steps" data-testid="install-steps">
    <ol class="install-steps__list">
      <li v-for="(step, index) in steps" :key="step.text" class="install-steps__step">
        <span class="install-steps__number" aria-hidden="true">{{ index + 1 }}</span>
        <AppIcon v-if="step.icon" :name="step.icon" :size="20" />
        <span v-else class="install-steps__no-icon" aria-hidden="true" />
        <span>{{ step.text }}</span>
      </li>
    </ol>
    <p class="install-steps__note">{{ t.panels.install.ownLibrary }}</p>
    <AppButton
      variant="accent-2"
      icon="export"
      :disabled="nothingToExport"
      :disabled-body="t.projects.emptyTitle"
      data-testid="install-export-library"
      @click="emit('export-library')"
    >
      {{ t.transfer.exportLibraryButton }}
    </AppButton>
  </div>
</template>

<style scoped>
.install-steps {
  padding: 0 var(--space-10) var(--space-4);
}

.install-steps__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.install-steps__step {
  display: grid;
  grid-template-columns: var(--space-16) 20px minmax(0, 1fr);
  align-items: center;
  column-gap: var(--space-8);
  min-height: var(--panel-item-height);
  font: var(--type-body);
  color: var(--ink);
}

.install-steps__number {
  font: var(--type-meta);
  color: var(--muted);
}

.install-steps__note {
  margin: var(--space-8) 0;
  font: var(--type-body);
  color: var(--muted);
}
</style>
