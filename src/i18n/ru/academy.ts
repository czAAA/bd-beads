import type { AcademyTranslations } from '../en/academy'

export const academy: AcademyTranslations = {
  academy: {
    title: 'Академия',
    notTranslated: 'Эта статья ещё не переведена на ваш язык.',
    line: 'Освойте приложение, а потом сплетите изделие по своей схеме.',
    search: 'Поиск по Академии',
    noMatch: 'Нет статей по запросу «{query}».',
    clearSearch: 'Очистить поиск',
    patternToPiece: 'От схемы до изделия',
    theApp: 'Приложение',
    stages: { draw: 'Рисунок', export: 'Экспорт', weave: 'Плетение', finish: 'Завершение' },
    areas: { start: 'Начало', draw: 'Рисование', colors: 'Цвета', frames: 'Рамки', keep: 'Сохранение' },
    articleCount: { one: '{count} статья', few: '{count} статьи', many: '{count} статей', other: '{count} статьи' },
    minRead: '{count} мин чтения',
    allTechniques: 'Все',
    stageLabel: '{stage}, {count}',
    demos: {
      'peyote-bracelet': 'Демо: браслет мозаичным плетением',
      'draw-frame-export': 'Демо: рисунок, рамка, экспорт',
      'row-done': 'Демо: «Ряд готов», ряд за рядом',
      'keep-your-place': 'Демо: на следующий ряд и назад',
    },
    pause: 'Пауза',
    play: 'Продолжить',
    openFromHere: 'Открыть редактор отсюда',
    tryInEditor: 'Попробовать в редакторе',
    back: 'Назад',
    next: 'Дальше',
    beadSizes: { height: 'высота', length: 'длина', depth: 'глубина' },
    enlarge: 'Увеличить картинку',
  },
}
