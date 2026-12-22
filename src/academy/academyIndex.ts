import { APP_AREAS, STAGES, type AppArea, type Stage } from '../domain/academyArticle'
import type { ShownArticle } from './articles'

// The Stage is kept in the address, so Back and a shared link find it again.

const STAGE_KEY = 'stage'

export interface StageArticles {
  stage: Stage
  articles: ShownArticle[]
}

export interface AreaArticles {
  area: AppArea
  articles: ShownArticle[]
}

/** A pattern-to-piece Article always has one, an app one may. */
const stageOfArticle = ({ article: { category } }: ShownArticle): Stage | undefined => category.stage

/** In either category. */
export function stageCounts(articles: readonly ShownArticle[]): Record<Stage, number> {
  return Object.fromEntries(STAGES.map((stage) => [stage, articles.filter((shown) => stageOfArticle(shown) === stage).length])) as Record<Stage, number>
}

/** With a Stage chosen an app Article with no Stage hides. A group with no Article is left out. */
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

/** None for a word that is no Stage. */
export function stageOf(search: string): Stage | undefined {
  const asked = new URLSearchParams(search).get(STAGE_KEY)
  return STAGES.find((stage) => stage === asked)
}

/** Anything else the query holds is kept. */
export function withStage(search: string, stage: Stage | undefined): string {
  const query = new URLSearchParams(search)
  if (stage) query.set(STAGE_KEY, stage)
  else query.delete(STAGE_KEY)
  const text = query.toString()
  return text ? `?${text}` : ''
}
