import { onScopeDispose, ref } from 'vue'
import type { Stage } from '../domain/academyArticle'
import { stageOf, withStage } from './academyIndex'

/** Each choice is a history entry, so Back returns to the previous one and a shared link opens on it. */
export function useChosenStage() {
  const chosen = ref<Stage | undefined>(stageOf(location.search))

  function choose(stage: Stage | undefined) {
    if (stage === chosen.value) return
    chosen.value = stage
    const { pathname, search, hash } = location
    history.pushState(null, '', `${pathname}${withStage(search, stage)}${hash}`)
  }

  const onPopState = () => (chosen.value = stageOf(location.search))
  window.addEventListener('popstate', onPopState)
  onScopeDispose(() => window.removeEventListener('popstate', onPopState))

  return { chosen, choose }
}
