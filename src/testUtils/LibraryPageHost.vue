<script setup lang="ts">
import LibraryPage from '../components/project/LibraryPage.vue'
import { provideLibraryPage, type LibraryPageContext } from '../composables/shell/useAppShell'
import type { libraryPageContext } from './libraryPageContext'

const props = defineProps<{ context: ReturnType<typeof libraryPageContext> }>()
provideLibraryPage(props.context as unknown as LibraryPageContext)
</script>

<template>
  <LibraryPage />
</template>
