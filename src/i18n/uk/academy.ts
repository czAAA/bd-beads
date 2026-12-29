import type { AcademyTranslations } from '../en/academy'

export const academy: AcademyTranslations = {
  academy: {
    title: 'Академія',
    notTranslated: 'Цю статтю ще не перекладено вашою мовою.',
    line: 'Опануйте застосунок, а потім сплетіть виріб за своєю схемою.',
    search: 'Пошук в Академії',
    noMatch: 'Немає статей за запитом «{query}».',
    clearSearch: 'Очистити пошук',
    patternToPiece: 'Від схеми до виробу',
    theApp: 'Застосунок',
    stages: { draw: 'Малюнок', export: 'Експорт', weave: 'Плетіння', finish: 'Завершення' },
    areas: { start: 'Початок', draw: 'Малювання', colors: 'Кольори', frames: 'Рамки', keep: 'Збереження' },
    articleCount: { one: '{count} стаття', few: '{count} статті', many: '{count} статей', other: '{count} статті' },
    minRead: '{count} хв читання',
    allTechniques: 'Усі',
    stageLabel: '{stage}, {count}',
    demos: {
      'peyote-bracelet': 'Демо: браслет мозаїчним плетінням',
      'draw-frame-export': 'Демо: малюнок, рамка, експорт',
      'row-done': 'Демо: «Ряд готовий», ряд за рядом',
      'keep-your-place': 'Демо: на наступний ряд і назад',
    },
    pause: 'Пауза',
    play: 'Продовжити',
    openFromHere: 'Відкрити редактор звідси',
    tryInEditor: 'Спробувати в редакторі',
    back: 'Назад',
    next: 'Далі',
    beadSizes: { height: 'висота', length: 'довжина', depth: 'глибина' },
    enlarge: 'Збільшити зображення',
  },
}
