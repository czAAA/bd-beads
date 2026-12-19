import type { AppArea, Stage } from '../../domain/academyArticle'
import type { PluralForms } from '../plural'

/** The Academy (ticket 1392; Academy card, copy/academy.md). */
export interface AcademyTranslations {
  academy: {
    /** Its name: the page's title, the Menu row, the article's back pill. */
    title: string
    /** Above an Article shown in English, as the language has no file of its own yet. */
    notTranslated: string
    /** The index's line under its title (ticket 1394). */
    line: string
    /** The search field's placeholder and label. */
    search: string
    /** The quiet line when a search finds nothing (ticket 1395): "No articles match “{query}”." */
    noMatch: string
    /** The search field's clear button, and the link button under the empty state. */
    clearSearch: string
    /** The first category's head. */
    patternToPiece: string
    /** The second category's head. */
    theApp: string
    /** Each Stage's name, on the path, its group heads and its chips ("Draw"); never a number. */
    stages: Record<Stage, string>
    /** Each area of The app, on its group's head and its Articles' chip. */
    areas: Record<AppArea, string>
    /** A category's or a Stage's count of Articles: "{count} articles". */
    articleCount: PluralForms
    /** An Article card's read time: "{count} min read". */
    minRead: string
    /** The technique chip of an Article for every Technique. */
    allTechniques: string
    /** A stage button's name: its number and name, then its count ("1 Draw, 4 articles"). */
    stageLabel: string
    /** The Article's list of its headings (ticket 1396): the `nav`'s name and its label. */
    onThisPage: string
    /** An Article's live demo (ticket 1397): its chip, its Pause and Play, and its Open editor from here, the words
     * What's inside's demo uses. */
    demo: string
    pause: string
    play: string
    openFromHere: string
    /** The Article's way into the editor, at its end. */
    tryInEditor: string
    /** The tile to the Article before, at the end of an Article. */
    back: string
    /** The tile to the Article after. */
    next: string
  }
}
