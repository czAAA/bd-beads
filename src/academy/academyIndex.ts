import { APP_AREAS, STAGES, type AppArea, type Stage } from '../domain/academyArticle'
import type { ShownArticle } from './articles'

// The Academy's index (tickets 1394, 1409; Academy card, The index): From pattern to piece by its four Stages, The app by area,
// and the Stage a press chose, kept in the address as `?stage=weave` so Back and a shared link find it again.

/** The query key that holds the chosen Stage. */
const STAGE_KEY = 'stage'

/** A Stage and its Articles, in their order. */
export interface StageArticles {
  stage: Stage
  articles: ShownArticle[]
}

/** An area of The app and its Articles, in their order. */
export interface AreaArticles {
  area: AppArea
  articles: ShownArticle[]
}

/** The Stage an Article is filed under, if any: a pattern-to-piece Article always has one, an app one may. */
const stageOfArticle = ({ article: { category } }: ShownArticle): Stage | undefined => category.stage

/** How many of `articles` each Stage holds, in either category: its Tooltip's count (ticket 1409). */
export function stageCounts(articles: readonly ShownArticle[]): Record<Stage, number> {
  return Object.fromEntries(STAGES.map((stage) => [stage, articles.filter((shown) => stageOfArticle(shown) === stage).length])) as Record<Stage, number>
}

/** The index's two categories from `articles` (in their order), as the chosen Stage leaves them (ticket 1409): With no
 * Stage chosen, everything; with one, only its Articles (an app Article with no Stage hides). Pattern-to-piece Articles
 * are grouped by Stage and The app's by area, and a group with no Article is left out. */
export function academyIndex(articles: readonly ShownArticle[], chosen?: Stage): { stages: StageArticles[]; areas: AreaArticles[] } {
  const kept = chosen ? articles.filter((shown) => stageOfArticle(shown) === chosen) : articles
  const stages = STAGES.map((stage) => ({
    stage,
    articles: kept.filter(({ article: { category } }) => category.kind === 'pattern-to-piece' && category.stage === stage),
  })).filter((group) => group.articles.length > 0)
  const areas = APP_AREAS.map((area) => ({
    area,
    articles: kept.filter(({ article: { category } }) => category.kind === 'app' && category.area === area),
  })).filter((group) => group.articles.length > 0)
  return { stages, areas }
}

/** The Stage an address's query names; none for no Stage or a word that is none. */
export function stageOf(search: string): Stage | undefined {
  const asked = new URLSearchParams(search).get(STAGE_KEY)
  return STAGES.find((stage) => stage === asked)
}

/** `search` with `stage` chosen, or with none; anything else the query holds is kept. */
export function withStage(search: string, stage: Stage | undefined): string {
  const query = new URLSearchParams(search)
  if (stage) query.set(STAGE_KEY, stage)
  else query.delete(STAGE_KEY)
  const text = query.toString()
  return text ? `?${text}` : ''
}
