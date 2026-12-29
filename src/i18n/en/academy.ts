import type { AppArea, Stage } from '../../domain/academyArticle'
import type { Translated } from '../translated'

export const academy = {
  academy: {
    title: 'Academy',
    /** Above an Article shown in English. */
    notTranslated: 'This article isn\'t translated into your language yet.',
    line: 'Learn the app, then weave your pattern into a piece.',
    search: 'Search the Academy',
    noMatch: 'No articles match “{query}”.',
    clearSearch: 'Clear search',
    patternToPiece: 'From pattern to piece',
    theApp: 'The app',
    stages: { draw: 'Draw', export: 'Export', weave: 'Weave', finish: 'Finish' } satisfies Record<Stage, string>,
    areas: { start: 'Start', draw: 'Draw', colors: 'Colors', frames: 'Frames', keep: 'Keep' } satisfies Record<AppArea, string>,
    articleCount: { one: '{count} article', other: '{count} articles' },
    minRead: '{count} min read',
    /** The technique chip of an Article for every Technique. */
    allTechniques: 'All',
    /** {count} is `articleCount`. */
    stageLabel: '{stage}, {count}',
    /** A demo's figure, by the demo's name in the Articles; no two alike. */
    demos: {
      'peyote-bracelet': 'Demo: peyote bracelet',
      'draw-frame-export': 'Demo: draw, frame, export',
      'row-done': 'Demo: Row done, row by row',
      'keep-your-place': 'Demo: on to the next row and back',
    },
    /** The words the Homepage's `inside` uses, down to `openFromHere`. */
    pause: 'Pause',
    play: 'Play',
    openFromHere: 'Open editor from here',
    tryInEditor: 'Try it in the editor',
    /** To the Article before; `next` to the one after. */
    back: 'Back',
    next: 'Next',
    /** On the drawing of a bead's sizes: the first two from its side, `depth` from its end. */
    beadSizes: { height: 'height', length: 'length', depth: 'depth' },
    /** The name of the button that is a picture or a drawing in an Article. */
    enlarge: 'Enlarge picture',
  },
}

export type AcademyTranslations = Translated<typeof academy>
