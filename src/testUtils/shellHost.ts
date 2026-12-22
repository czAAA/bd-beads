import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, type Component } from 'vue'
import { provideAppShell } from '../composables/shell/useAppShell'
import type { OpenPanel } from '../composables/shell/openPanel'
import { browserServices, type Services } from '../services'

/** Under the app's real wiring and nothing else of the App. Hands back the wired contexts too, to open a panel or
 * answer for a part that isn't mounted (the strip's Undo). */
export function mountShellParts(...parts: Component[]) {
  return mountShellPartsOn({}, ...parts)
}

/** `services` take the place of the browser's. */
export function mountShellPartsOn(services: Partial<Services>, ...parts: Component[]) {
  let wired!: ReturnType<typeof provideAppShell>
  const Host = defineComponent({
    setup() {
      wired = provideAppShell({ ...browserServices, ...services })
      return () => parts.map((part) => h(part))
    },
  })
  const wrapper = mount(Host, { attachTo: document.body })
  async function openPanel(panel: OpenPanel) {
    wired.panels.overlays.openPanel = panel
    await nextTick()
  }
  return { wrapper, openPanel, ...wired }
}
