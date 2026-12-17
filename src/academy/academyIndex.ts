import { APP_AREAS, STAGES, type AppArea, type Stage } from '../domain/academyArticle'
import type { ShownArticle } from './articles'

// The Academy's index (ticket 1394; Academy card, The index): From pattern to piece by its four Stages, The app by area,
// and the Stage a press chose, kept in the address as `?stage=weave` so Back and a shared link find it again.

/** Each Stage's word in the address. */
const STAGE_SLUGS: Record<Stage, string> = { 1: 'draw', 2: 'export', 3: 'weave', 4: 'finish' }

/** The query key that holds the chosen Stage. */
const STAGE_KEY = 'stage'

/** A Stage and its Articles, in their order; none for a Stage with no Article yet. */
export interface StageArticles {
  stage: Stage
  articles: ShownArticle[]
}

/** An area of The app and its Articles, in their order. */
export interface AreaArticles {
  area: AppArea
  articles: ShownArticle[]
}

/** The index's two categories from `articles` (in their order): every Stage, and only the areas that have Articles. */
export function academyIndex(articles: readonly ShownArticle[]): { stages: StageArticles[]; areas: AreaArticles[] } {
  const stages = STAGES.map((stage) => ({
    stage,
    articles: articles.filter(({ article: { category } }) => category.kind === 'pattern-to-piece' && category.stage === stage),
  }))
  const areas = APP_AREAS.map((area) => ({
    area,
    articles: articles.filter(({ article: { category } }) => category.kind === 'app' && category.area === area),
  })).filter((group) => group.articles.length > 0)
  return { stages, areas }
}

/** The Stage an address's query names; none for no Stage or a word that is none. */
export function stageOf(search: string): Stage | undefined {
  const asked = new URLSearchParams(search).get(STAGE_KEY)
  return STAGES.find((stage) => STAGE_SLUGS[stage] === asked)
}

/** `search` with `stage` chosen, or with none; anything else the query holds is kept. */
export function withStage(search: string, stage: Stage | undefined): string {
  const query = new URLSearchParams(search)
  if (stage) query.set(STAGE_KEY, STAGE_SLUGS[stage])
  else query.delete(STAGE_KEY)
  const text = query.toString()
  return text ? `?${text}` : ''
}
