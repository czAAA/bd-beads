import { onScopeDispose, ref } from 'vue'
import type { Stage } from '../domain/academyArticle'
import { stageOf, withStage } from './academyIndex'

/** The page's address and history, as much as the chosen Stage needs. */
interface StagePage {
  location: Pick<Location, 'pathname' | 'search' | 'hash'>
  history: Pick<History, 'pushState'>
  events: Pick<Window, 'addEventListener' | 'removeEventListener'>
}

/** The Stage a press on the index's path chose (ticket 1394; Academy card, The index), kept in the address as
 * `?stage=weave`: each choice is a history entry, so Back returns to the previous one and a shared link opens on it. */
export function useChosenStage(page: StagePage = { location: window.location, history: window.history, events: window }) {
  const chosen = ref<Stage | undefined>(stageOf(page.location.search))

  /** Chooses `stage`, or none, as a new entry on the tab's history. */
  function choose(stage: Stage | undefined) {
    if (stage === chosen.value) return
    chosen.value = stage
    const { pathname, search, hash } = page.location
    page.history.pushState(null, '', `${pathname}${withStage(search, stage)}${hash}`)
  }

  const onPopState = () => (chosen.value = stageOf(page.location.search))
  page.events.addEventListener('popstate', onPopState)
  onScopeDispose(() => page.events.removeEventListener('popstate', onPopState))

  return { chosen, choose }
}
