<script setup lang="ts">
import AppButton from '../components/ui/AppButton.vue'
import { SOURCE_URL } from '../data/sourceLink'
import { useI18n } from '../i18n/useI18n'

defineProps<{ of: 'openSource' | 'sayHello'; tooltip?: string }>()
const emit = defineEmits<{ feedback: [] }>()
const { t } = useI18n()
</script>

<template>
  <AppButton v-if="of === 'openSource'" size="sm" trailing-icon="external" :tooltip="tooltip" :href="SOURCE_URL" data-testid="homepage-coffee-source">{{ t.homepage.coffee.source }}</AppButton>
  <AppButton v-else size="sm" :tooltip="tooltip" data-testid="homepage-send-feedback" @click="emit('feedback')">{{ t.panels.menu.sendFeedback }}</AppButton>
</template>
