import { nextTick, ref } from 'vue'

export function useA11yAnnouncer() {
  const announcement = ref('')

  function announce(text: string) {
    // Cleared first, so the same words said twice are still heard twice.
    announcement.value = ''
    void nextTick(() => {
      announcement.value = text
    })
  }

  return { announcement, announce }
}
