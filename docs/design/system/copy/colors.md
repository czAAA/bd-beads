# Colors copy

The copy approved for the Colors area's strings (`colorNames`, `palette`, `replaceBead`: `src/i18n/en/colors.ts` and the same file of each language), ticket by ticket in the order it was approved. The rules it follows are in [`writing.md`](../writing.md). A new ticket's approved copy goes at the end of this file.

## Replace bead? per layer (ticket 0687)

The confirmation asked from a layer's panel (ConfirmDialogs card): the layer, its Bead's size in mm before and after, then for the Frame its Estimated size, always in mm. Following the Confirm pattern: what changes, then that it can be undone. The other five languages say the same in the app.

| English | Русский |
|---|---|
| The Canvas's Bead changes from {old} to {new}. The Canvas will look different in proportion, but your design and its bead count stay exactly the same. You can undo this. | Бисер холста меняется с {old} на {new}. Пропорции холста будут выглядеть иначе, но рисунок и число бисеринок останутся точно такими же. Это действие можно отменить. |
| The Frame's Bead changes from {old} to {new}, so the Frame will be about {newSize} instead of {oldSize}. It will look different in proportion, but your design and its bead count stay exactly the same. You can undo this. | Бисер рамки меняется с {old} на {new}, поэтому рамка будет примерно {newSize} вместо {oldSize}. Её пропорции будут выглядеть иначе, но рисунок и число бисеринок останутся точно такими же. Это действие можно отменить. |
| The Frame's Bead changes from {old} to {new}, so the Frame will be about {newSize} instead of {oldSize}. A loop holds as many beads as fit it, so the number in each may change; beads that no longer fit are hidden, not lost. You can undo this. | Бисер рамки меняется с {old} на {new}, поэтому рамка будет примерно {newSize} вместо {oldSize}. В петле столько бисеринок, сколько в ней помещается, поэтому их число может измениться; те, что не помещаются, скрываются, но не пропадают. Это действие можно отменить. |

## Bead colors filters (ticket 0713)

The two filter rows of the Bead colors list (BeadColors card) and its empty state. A value's name is "{name}, {count}" in every language (Chinese with its own comma). `{filters}` is the on values as the language lists them (`Intl.ListFormat`, "matte or luster"), Finishes in lowercase first, then families; `{sizes}` is a list with "and". The word is "filter", never "facet".

| English | Русский | Українська | Беларуская | 中文 | Español | Polski |
|---|---|---|---|---|---|---|
| Color (the row) | Цвет | Колір | Колер | 颜色 | Color | Kolor |
| Finish (the row) | Покрытие | Покриття | Пакрыццё | 表面处理 | Acabado | Wykończenie |
| Clear filters | Сбросить фильтры | Скинути фільтри | Скінуць фільтры | 清除筛选 | Quitar filtros | Wyczyść filtry |
| No code matches {query}. | Нет кодов по запросу {query}. | Немає кодів за запитом {query}. | Няма кодаў па запыце {query}. | 没有编号匹配 {query}。 | Ningún código coincide con {query}. | Żaden kod nie pasuje do {query}. |
| No {filters} codes match {query}. | Нет кодов по запросу {query} с фильтрами: {filters}. | Немає кодів за запитом {query} з фільтрами: {filters}. | Няма кодаў па запыце {query} з фільтрамі: {filters}. | 在{filters}中没有编号匹配 {query}。 | Ningún código coincide con {query} con los filtros: {filters}. | Żaden kod nie pasuje do {query} przy filtrach: {filters}. |
| No {filters} codes. | Нет кодов с фильтрами: {filters}. | Немає кодів з фільтрами: {filters}. | Няма кодаў з фільтрамі: {filters}. | {filters}中没有编号。 | Ningún código con los filtros: {filters}. | Żaden kod nie pasuje do filtrów: {filters}. |
| {code} exists in {sizes}, not in {size}. | {code} есть в {sizes}, но не в {size}. | {code} є в {sizes}, але не в {size}. | {code} ёсць у {sizes}, але не ў {size}. | {code} 有 {sizes}，没有 {size}。 | {code} existe en {sizes}, no en {size}. | {code} istnieje w {sizes}, nie w {size}. |

## The Bead's palette (ticket 0745)

The BeadColors list made wider and quieter. The entry button is named for what it does with the Bead whose colors it lists: "Add {bead} colors", where `{bead}` is the Bead's label (Brand, Form factor and size, a literal in every language: "Miyuki Delica 11/0"). "Palette" means the Project's own swatches only, so the color popover says it once, as the label over the Project's grid (ticket 0960, UX-047: "Palette {bead}" under that label read as a second Palette); the Project's Palette keeps its words ("In the Palette", "Add {code} to the Palette"). The counts take the "Label: number" form in every language, so they need no plural. The two notes now in the Info button's Tooltip keep their existing words ("Approximate colors: …", "A color that comes out the same …"), and so do Clear filters and the empty-state sentences above. The entry's old name "Bead colors" (Convert image's match-to choice keeps it) and "Showing the first {count}. Search to narrow the list." are gone. Russian, Ukrainian, Belarusian, Chinese, Spanish and Polish are proposals for review with the build.

| English | Русский | Українська | Беларуская | 中文 | Español | Polski |
|---|---|---|---|---|---|---|
| Add {bead} colors (the entry button; "Palette {bead}" before ticket 0960) | Добавить цвета {bead} | Додати кольори {bead} | Дадаць колеры {bead} | 添加 {bead} 颜色 | Añadir colores de {bead} | Dodaj kolory {bead} |
| About these colors (the Info button's name) | Об этих цветах | Про ці кольори | Пра гэтыя колеры | 关于这些颜色 | Sobre estos colores | O tych kolorach |
| codes: {count} (the count line) | кодов: {count} | кодів: {count} | кодаў: {count} | 色号：{count} | códigos: {count} | kodów: {count} |
| first {count} shown | показаны первые {count} | показано перші {count} | паказаны першыя {count} | 显示前 {count} 个 | se muestran los primeros {count} | pokazano pierwsze {count} |
| Filters (the narrow layout's button) | Фильтры | Фільтри | Фільтры | 筛选 | Filtros | Filtry |
| Filters, {count} on (its name while values are on) | Фильтры, включено: {count} | Фільтри, увімкнено: {count} | Фільтры, уключана: {count} | 筛选，已开启 {count} 个 | Filtros, activos: {count} | Filtry, włączone: {count} |

## The Palette's letters and a Bead color pressed out (ticket 1092)

The Palette's Letters switch reuses the Frame's word, "Letters". A letter another color has is traded, never refused, and one line says which color got which. A row of the Bead colors list that the Palette holds says "In the Palette"; a default color's says "Default color", and a row whose color the Palette holds under another code says "Same color". The names of rows and swatches start with the words shown (WCAG 2.5.3).

| English | Русский | Українська | Беларуская | 中文 | Español | Polski |
|---|---|---|---|---|---|---|
| Show each color's letter on its swatch and on the Canvas's beads; the Frame has its own switch. (the Palette's Letters Tooltip) | Показывать букву цвета на его образце и на бисеринках холста; у рамки свой переключатель. | Показувати літеру кольору на його зразку й на бісеринах полотна; рамка має свій перемикач. | Паказваць літару колеру на яго ўзоры і на бісерынках палатна; у рамкі свой пераключальнік. | 在色块和画布的珠子上显示每种颜色的字母；边框有自己的开关。 | Muestra la letra de cada color en su muestra y en las cuentas del lienzo; el marco tiene su propio interruptor. | Pokazuj literę koloru na jego próbce i na koralikach płótna; ramka ma własny przełącznik. |
| {name}, letter {letter} (a swatch's name while it shows its letter) | {name}, буква {letter} | {name}, літера {letter} | {name}, літара {letter} | {name}，字母 {letter} | {name}, letra {letter} | {name}, litera {letter} |
| {letter}, change the letter of {name} (the letter button in Edit Palette; goes with ticket 1480) | {letter}, изменить букву цвета {name} | {letter}, змінити літеру кольору {name} | {letter}, змяніць літару колеру {name} | {letter}，更改 {name} 的字母 | {letter}, cambiar la letra de {name} | {letter}, zmień literę koloru {name} |
| Letter of {name} (the Letter icon's name and Tooltip on Edit palette's line, ticket 1480, and its field) | Буква цвета {name} | Літера кольору {name} | Літара колеру {name} | {name} 的字母 | Letra de {name} | Litera koloru {name} |
| {name} is now {letter}. {other} had it and is now {otherLetter}. (after a trade) | {name}: теперь буква {letter}. Раньше она была у цвета {other}, теперь у него {otherLetter}. | {name}: тепер літера {letter}. Раніше вона була в кольору {other}, тепер у нього {otherLetter}. | {name}: цяпер літара {letter}. Раней яна была ў колеру {other}, цяпер у яго {otherLetter}. | {name} 的字母现在是 {letter}。{other} 原来用这个字母，现在是 {otherLetter}。 | {name} ahora es {letter}. {other} la tenía y ahora es {otherLetter}. | {name} ma teraz literę {letter}. Miał ją {other}, który ma teraz {otherLetter}. |
| Same color (a row whose color the Palette holds under another code) | Тот же цвет | Той самий колір | Той самы колер | 颜色相同 | Mismo color | Ten sam kolor |
| Default color (a default color's row) | Стандартный цвет | Стандартний колір | Стандартны колер | 默认颜色 | Color predeterminado | Kolor domyślny |
| {name}, in the Palette, a default color that can't be removed | {name}, в палитре, стандартный цвет, убрать нельзя | {name}, у палітрі, стандартний колір, прибрати не можна | {name}, у палітры, стандартны колер, прыбраць нельга | {name}，已在调色板，默认颜色无法移除 | {name}, en la paleta, un color predeterminado que no se puede quitar | {name}, w palecie, kolor domyślny, którego nie można usunąć |
| {name}, remove from the Palette (a row the Palette holds) | {name}, убрать из палитры | {name}, прибрати з палітри | {name}, прыбраць з палітры | {name}，从调色板移除 | {name}, quitar de la paleta | {name}, usuń z palety |
| {name}, in the Palette (the same row where nothing removes it) | {name}, в палитре | {name}, у палітрі | {name}, у палітры | {name}，已在调色板 | {name}, en la paleta | {name}, w palecie |
| A press on a code that is in the Palette takes it out again. (the Info button's third note) | Нажатие на код, который уже в палитре, убирает его из неё. | Натискання на код, який уже в палітрі, прибирає його з неї. | Націск на код, які ўжо ў палітры, прыбірае яго з яе. | 再按一次已在调色板中的色号，可将它移除。 | Al pulsar un código que ya está en la paleta, se quita de ella. | Naciśnięcie kodu, który jest już w palecie, usuwa go z niej. |

## The Palette in sections (ticket 1224, approved 2026-11-24, in the app since ticket 1226)

ADR 0103's sections and the one Add another color (PaletteSwatches card). A catalog code in the list is named with its catalog, so a newcomer reads "TOHO code 1", not a bare "1" (owner, 2026-11-24); the head and a swatch's Tooltip read "Red · DB723" (owner, 2026-11-27, ticket 1261). Catalog names (TOHO, Miyuki Delica, Miyuki Round) are literals in every language. "Add {bead} colors" and "Default colors can't be removed" go. English and Russian are approved; the other languages are proposals for review with the build (1226).

| English | Русский | Українська | Беларуская | 中文 | Español | Polski |
|---|---|---|---|---|---|---|
| Custom colors (the section of wheel and canvas colors) | Свои цвета | Власні кольори | Свае колеры | 自定义颜色 | Colores personalizados | Własne kolory |
| Add another color (the one button under the Palette, and its popover's name) | Добавить ещё цвет | Додати ще колір | Дадаць яшчэ колер | 添加其他颜色 | Añadir otro color | Dodaj kolejny kolor |
| Bead colors (the popover's first tab) | Цвета бисера | Кольори бісеру | Колеры бісеру | 珠子颜色 | Colores de cuentas | Kolory koralików |
| Custom color (the popover's second tab) | Свой цвет | Власний колір | Свой колер | 自定义颜色 | Color personalizado | Własny kolor |
| Basic colors (the twelve under the Custom color picker) | Основные цвета | Основні кольори | Асноўныя колеры | 基本颜色 | Colores básicos | Kolory podstawowe |
| Add all (adds the basic colors the Palette lacks) | Добавить все | Додати всі | Дадаць усе | 全部添加 | Añadir todos | Dodaj wszystkie |
| {section} code {code} (a list row's first line; "TOHO code 1") | {section}, код {code} | {section}, код {code} | {section}, код {code} | {section} 色号 {code} | {section}, código {code} | {section}, kod {code} |
| Already in {section} as code {code}, so it's added a shade apart. (the nudge Note) | Такой цвет уже есть: {section}, код {code}. Поэтому он добавлен на тон иначе. | Такий колір уже є: {section}, код {code}. Тому його додано на тон інакше. | Такі колер ужо ёсць: {section}, код {code}. Таму ён дададзены на тон інакш. | {section} 色号 {code} 已是此颜色，因此添加时略作区分。 | Ya está en {section} como código {code}, así que se añade con un tono de diferencia. | Ten kolor już jest: {section}, kod {code}, więc dodano go o odcień inaczej. |
| Already in Custom colors, so it's added a shade apart. | Такой цвет уже есть в своих цветах, поэтому он добавлен на тон иначе. | Такий колір уже є у власних кольорах, тому його додано на тон інакше. | Такі колер ужо ёсць у сваіх колерах, таму ён дададзены на тон інакш. | 自定义颜色中已有此颜色，因此添加时略作区分。 | Ya está en Colores personalizados, así que se añade con un tono de diferencia. | Ten kolor już jest we własnych kolorach, więc dodano go o odcień inaczej. |
| Move section {section} (a section's label line in Edit palette) | Переставить раздел {section} | Перемістити розділ {section} | Перасунуць раздзел {section} | 移动 {section} 分组 | Mover la sección {section} | Przenieś sekcję {section} |
| Remove section {section} | Убрать раздел {section} | Прибрати розділ {section} | Прыбраць раздзел {section} | 移除 {section} 分组 | Quitar la sección {section} | Usuń sekcję {section} |
| Remove the {section} colors? (its confirmation's title; Custom colors keeps "Remove all custom colors?") | Убрать цвета {section}? | Прибрати кольори {section}? | Прыбраць колеры {section}? | 移除 {section} 的颜色？ | ¿Quitar los colores de {section}? | Usunąć kolory {section}? |

## Replace color (ticket 1469, approved 2026-12-24, in the app since tickets 1470 and 1471)

The Replace color strip, Edit palette and the toast (ReplaceColor and PaletteSwatches cards). The heading's bead count is the app's own "{count} beads"; Close, Undo, Custom color, Bead colors and "Palette colors" are existing strings; "Replace color" itself is in `tools.md`. The owner approved the English; the other languages are proposals for review with the build. A "—" is a plural form the language doesn't have. Edit palette's Replace | Remove gave way to a line under the swatches (design ticket 1479, approved 2026-12-25, not yet in the app: ticket 1480); its icons are named "Letter of {name}" (above), "Remove {hex} from the Palette" and "Replace {name}", all strings the app has.

| English | Русский | Українська | Беларуская | 中文 | Español | Polski |
|---|---|---|---|---|---|---|
| Replace {name} (the heading; a swatch's name and Tooltip; {name} is the code, or the hex) | Заменить {name} | Замінити {name} | Замяніць {name} | 替换 {name} | Reemplazar {name} | Zamień {name} |
| All (the Selection's colors) | Все | Усі | Усе | 全部 | Todos | Wszystkie |
| Colors to replace (the name of that choice) | Какие цвета заменить | Які кольори замінити | Якія колеры замяніць | 要替换的颜色 | Colores que reemplazar | Kolory do zamiany |
| Search more | Найти ещё | Знайти ще | Знайсці яшчэ | 搜索更多 | Buscar más | Szukaj więcej |
| Puts the beads back (the old color's Tooltip) | Вернёт бисеринки, как было | Поверне бісерини, як було | Верне бісерынкі, як было | 恢复珠子原来的颜色 | Devuelve las cuentas a como estaban | Przywraca poprzedni kolor koralików |
| Replace (the column heading) | Заменить | Замінити | Замяніць | 替换 | Reemplazar | Zamień |
| Remove (Edit palette's Replace | Remove; goes with ticket 1480) | Убрать | Прибрати | Прыбраць | 移除 | Quitar | Usuń |
| What a press on a color does (the name of that choice; goes with ticket 1480) | Что делает нажатие на цвет | Що робить натискання на колір | Што робіць націск на колер | 点按颜色时的操作 | Qué hace al pulsar un color | Co robi naciśnięcie koloru |
| Replace {count} color (one) | Заменить {count} цвет | Замінити {count} колір | Замяніць {count} колер | — | Reemplazar {count} color | Zamień {count} kolor |
| Replace {count} colors (few) | Заменить {count} цвета | Замінити {count} кольори | Замяніць {count} колеры | — | — | Zamień {count} kolory |
| Replace {count} colors (many) | Заменить {count} цветов | Замінити {count} кольорів | Замяніць {count} колераў | — | Reemplazar {count} de colores | Zamień {count} kolorów |
| Replace {count} colors (other) | Заменить {count} цвета | Замінити {count} кольору | Замяніць {count} колеру | 替换 {count} 种颜色 | Reemplazar {count} colores | Zamień {count} koloru |
| {count} bead replaced (one) | Заменена {count} бисеринка | Замінено {count} бісерину | Заменена {count} бісерынка | — | {count} cuenta reemplazada | Zamieniono {count} koralik |
| {count} beads replaced (few) | Заменены {count} бисеринки | Замінено {count} бісерини | Заменены {count} бісерынкі | — | — | Zamieniono {count} koraliki |
| {count} beads replaced (many) | Заменено {count} бисеринок | Замінено {count} бісерин | Заменена {count} бісерынак | — | {count} de cuentas reemplazadas | Zamieniono {count} koralików |
| {count} beads replaced (other) | Заменено {count} бисеринки | Замінено {count} бісерини | Заменена {count} бісерынкі | 已替换 {count} 颗珠子 | {count} cuentas reemplazadas | Zamieniono {count} koralika |
