import { onScopeDispose } from 'vue'
import { updateSummary } from '../../domain/waitingBuild'
import { whatsNewUrl } from '../../homepage/homepageRoute'
import { pagesBase } from '../../i18n/addressLocale'
import type { AppUpdates } from '../../services/offlineShell'
import type { FlowDeps } from './flowDeps'

export interface UpdatePromptDeps extends Pick<FlowDeps, 'messages' | 'locale' | 'showToast'> {
  updates: AppUpdates
}

// Nothing reloads by itself, so an update never takes the person's place on the canvas (ADR 0045); the toast stays
// until answered or closed.
export function useUpdatePrompt({ updates, messages, locale, showToast }: UpdatePromptDeps) {
  // What's new is a link: the editor keeps every change as it is made, so it leaves with nothing to do first.
  const leave = () => {}
  const stopListening = updates.onReady(locale, (waits) => {
    const t = messages()
    showToast(
      'update-ready',
      t.shell.updateReady,
      'info',
      { label: t.shell.updateReload, run: updates.apply },
      { persistent: true, secondAction: { label: t.homepage.whatsNew.name, href: whatsNewUrl(pagesBase()), run: leave }, update: updateSummary(waits) },
    )
  })
  onScopeDispose(stopListening)
}
