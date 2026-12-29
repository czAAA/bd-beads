# Writing

How the app talks: the voice, sentence patterns, one glossary, and how numbers, units and dates are written.

## Voice

- Plain and short: say what happened or what to do, in the fewest words that are still a full thought. No "please", no "oops", no exclamation marks, no emoji, no blame ("Enter a height.", not "You forgot the height!").
- Name things with the app's nouns (the glossary below) and the button's own words: "Import file", not "use the import feature".
- English is US English: color, gray, canceled. Sentence case everywhere; product nouns keep their capital (Bead, Palette, Technique, Frame, Row progress); the crafter's word "pattern" stays lower case.
- Russian: product nouns are lowercase like any noun (схема, бисер, палитра); a button quoted in a sentence goes in «ёлочки»; ё is always written (сохранённые, всё).
- **A label says the result, not the mechanism**: "How much to take", not "Tolerance". The crafter's own shop words stay ("Delica 11/0 · Peyote").
- **Where work is kept is said calmly**: a line about it (the welcome, the save reminder) says where it is and what keeps it, never "lost", "deleted" or "without warning".
- **A count or a list the app holds is a blank**, never typed into a string: Techniques, brands, picture formats. Lists are joined with `formatList`, which takes the serial comma in English.
- The Homepage's slogan and handwritten note are the one place with a lighter, drawn voice.
- A default name ("Project 1", "Frame 1") ends in its number, after a space, in every language.
- **No em dashes**, in any language: use a colon, a comma, brackets or two sentences. Russian rewrites the sentence instead of the dash between subject and predicate ("Эти размеры приблизительные.", not a dash before "оценка").
- **One colon rule for labels**: a key before its value takes a colon ("name: Moth", "maker:", "codes: {count}"); a section header never does ("project", "frame", "export"), in every language, the Chinese full-width colon too.
- **A help line fits the device in hand**: one rule for every line that says how to do something. Touch (the main pointer is a finger and the key chips are hidden) gets finger words and no keys or shortcut digits ("two fingers", "pinch", "take a photo", nothing to drop); a keyboard on an Apple device gets ⌘ ("⌘V", no plus); any other keyboard gets Ctrl ("Ctrl+V"). The key is a blank (`{pasteKey}`) filled by the app, never written into the string. Keyboard shortcuts (ShortcutsHelp) lists every key on every device, and it and the key chips write them for the keyboard: ⌘ and ⌫ on an Apple device, Shift before ⌘ ("Shift+⌘Z"), Ctrl and Del on any other.

## Sentence patterns

| Kind | Formula | English | Russian |
| --- | --- | --- | --- |
| Error | What happened. What to do. | This file can't be converted. Use PNG, JPEG, GIF, or WebP. | Этот файл нельзя сконвертировать. Подойдут PNG, JPEG, GIF или WebP. |
| Field error | What to enter. | Enter a height. | Укажите высоту. |
| Empty | What is missing. What to do next. | No Projects yet | Проектов пока нет |
| Result | Label: number, or a few words. | Projects added: 3. | Проектов добавлено: 3. |
| Loading | Doing what · to what. No full stop. | Converting the picture · 62% | Конвертируем изображение · 62 % |
| Tooltip | What it does, ending in a full stop; a name alone takes none. | Tap or drag to place beads in the chosen color. | Нажмите или проведите, чтобы ставить бисеринки выбранного цвета. |
| Confirm | Title as the question; what changes; can it be undone; button repeats the title. | Reset progress? … [Cancel] [Reset progress] | Сбросить прогресс? … [Отмена] [Сбросить прогресс] |

## Plurals and length

- Prefer "Label: number" so no plural is needed.
- An abbreviated unit takes no plural: "min", «млн», "mln".
- In Russian, Ukrainian, Belarusian and Polish a noun after a grid size is the genitive plural: «32×24 бисеринок».
- Where a count sits inside a sentence, use `Intl.PluralRules`: English has one and other, Russian, Ukrainian, Belarusian and Polish one, few and many, Spanish one, many and other, Chinese other only (1 бисеринка, 2 бисеринки, 5 бисеринок; 1 цвет, 2 цвета, 5 цветов).
- Longer languages: [responsive.md](responsive.md#longer-text).

## Glossary

The one glossary of the words the app shows, in every language. A line a stranger reads before they have a Frame uses the crafter's word, pattern; the model's nouns (Piece, Schema, Frame) are for the places where they act.

| English | Russian | Note |
| --- | --- | --- |
| Project | проект | Saved Projects / Сохранённые проекты; New Project / Новый проект |
| pattern | схема | The crafter's word, lower case, for what they are making, in lines read before there is a Frame: Turn a picture into a bead pattern. |
| Schema | схема | The beads a Frame holds (ADR 0050) |
| Bead / beads | бисеринка / бисер | One bead is бисеринка everywhere, never бусина or бисерина («4 бисеринки», «Бисеринок»); the material and amounts are бисер |
| Technique | техника плетения | Loom / ткачество, Peyote / мозаичное плетение, Brick stitch / кирпичное плетение |
| Palette | палитра |  |
| Row progress | прогресс по рядам | Row done / Ряд готов; Back a row / Назад на ряд; never a bare «Готово», which reads as closing something. The back step says where it goes: never "Previous row" or "Row not done". |
| Beads needed | Нужно бисера | Its count column: Beads / Бисеринок |
| Replace color | Заменить цвет | Beads of one color take another (ReplaceColor card); never "recolor", "swap color", "change color", «перекрасить» or «сменить цвет». Replace Bead / Заменить бисер is another action |
| Beads needed, in the Project panel | Нужно бисера | The Project's colors with their counts, Canvas and every Frame together; a Frame's Beads needed has the same name and counts that Frame only |
| Clear all beads | Очистить все бисеринки | Empties the Canvas and its Frames; the Project stays. "Delete" is for a Project, a Frame or a Motif |
| Save Project | Сохранить проект | The Project panel's button (ProjectPanel card); the name field's Save stays Сохранить |
| in this browser | в этом браузере | Where Projects are kept, said one way everywhere: Saved in this browser, Kept by this browser, removed from this browser, Couldn't save in this browser. Never "local browser" or "this device" for where the work lives |
| Mirror | Отражение | |
| Frame | рамка | Set Frame / Задать рамку; no Frame / без рамки. Defined where the Project panel's Frames section meets an empty Project: A Frame sets the size, the exports and Beads needed. |
| Piece | кусочек | Beads that touch; 1 кусочек, 2 кусочка, 5 кусочков |
| Folded beads | свёрнутые бисеринки | The Frame's own beads beyond its edge, out of sight (ADR 0066) |
| Canvas · Hand · Rulers | Холст · Рука · Линейки | The drawing area, the tool that moves it, the row and column numbers; the Canvas is холст everywhere, never полотно. Never "open canvas" (ADR 0050), except the Homepage's "An open Canvas". |
| filter | фильтр | Never "facet" |
| Project file | файл проекта | Buttons say Project file. The line where a person picks, drops or is offered the file names `.openbeads` too (Import file's Tooltip, the drop line, the not-a-Project-file error, the Export tile's body) |
| Export · Import | Экспорт · Импорт | Buttons use the verb: Экспортировать схему |
| Convert image | Конвертировать изображение | A Project made from a picture |
| Maker | автор | The name on exports: Имя автора, автор: {maker}, Изменить имя автора; never мастер |
| The Frame's edges | Сверху · Снизу · Слева · Справа | The edge cells of the Frame settings popover's size; a word with no room moves to its glyph's Tooltip |

## Ukrainian, Belarusian, Chinese, Spanish and Polish

The same voice and sentence patterns in each language; domain words are never retranslated (ADR 0039). Ukrainian and Belarusian follow the Russian column (same sentence patterns, «ялинки» for quoted buttons, one, few and many plurals); Belarusian is in the official orthography. Chinese is Simplified, drawn by the device's own font. Spanish and Polish address the reader as "tú" / "ty", in the imperative.

| English | Ukrainian | Belarusian |
| --- | --- | --- |
| Project | проєкт | праект |
| Schema | схема | схема |
| Bead / beads | бісерина / бісер | бісерына / бісер |
| Technique | техніка плетіння | тэхніка пляцення |
| Loom · Peyote · Brick stitch | Ткацтво · Мозаїчне плетіння · Цегляне плетіння | Ткацтва · Мазаічнае пляценне · Цаглянае пляценне |
| Palette | палітра | палітра |
| Row progress | прогрес за рядами | прагрэс па радках |
| Beads needed | Потрібно бісеру | Патрэбна бісеру |
| Frame | рамка | рамка |
| Piece | шматочок | кавалачак |
| Canvas · Hand · Rulers | Полотно · Рука · Лінійки | Палатно · Рука · Лінейкі |
| Mirror | Відображення | Адлюстраванне |
| Convert image | Конвертувати зображення | Канвертаваць выяву |
| Row done · Back a row | Ряд готовий · Назад на ряд; by columns Наступний · Назад на стовпець | Рад гатовы · Назад на рад; Слупок гатовы · Назад на слупок |
| The Frame's edges | Зверху · Знизу · Зліва · Справа | Верх · Ніз · Злева · Справа |

| English | Chinese | Spanish | Polish |
| --- | --- | --- | --- |
| Project | 项目 | proyecto | projekt |
| Schema | 图样 | esquema | schemat |
| Bead / beads | 珠子 | cuenta / cuentas | koralik / koraliki |
| Technique | 编织技法 | técnica | technika |
| Loom · Peyote · Brick stitch | 织机 · 佩奥 · 砖形 | Telar · Peyote · Punto ladrillo | Krosno · Peyote · Ścieg ceglasty |
| Palette | 调色板 | paleta | paleta |
| Row progress | 行进度 | progreso por filas | postęp rzędów |
| Beads needed | 所需珠子 | Cuentas necesarias | Potrzebne koraliki |
| Frame | 边框 | marco | ramka |
| Piece | 小块 | trozo | kawałek |
| Canvas · Hand · Rulers | 画布 · 抓手 · 标尺 | Lienzo · Mano · Reglas | Płótno · Ręka · Linijki |
| Mirror | 镜像 | Espejo | Odbicie |
| Convert image | 转换图片 | Convertir imagen | Konwertuj obraz |

Each noun has one word in each language, in every string: a bead is бісерина in Ukrainian, never намистина or бісеринка; the Frame is 边框 in Chinese, never 画框.

## Numbers, units and dates

| What | English | Russian | Rule |
| --- | --- | --- | --- |
| Counts | 1 424 | 1 424 | Group thousands from four digits (`Intl.NumberFormat`). English, Russian, Ukrainian, Belarusian and Polish use a no-break space; Spanish writes 1.424 and Chinese 1,424. |
| Decimals | 9.6 | 9,6 | The language's own decimal sign (a comma in Russian, Ukrainian, Belarusian, Spanish and Polish; a period in English and Chinese); at most one decimal for sizes. |
| Grid size | 60×80 | 60×80 | Beads across × down with ×, no spaces; the converter's Grid step, a Project's or Motif's row and the coffee sheet's title put a space each side. |
| Measured size | 9.6 × 10.4 cm | 9,6 × 10,4 см | × with spaces, one unit for both sides, cm from 10 mm up (as the app does). The same size reads in the same unit in a panel and on the Canvas: the Frame popover's Estimated size too. Only Replace bead? stays in mm, as it sets two Beads' sizes side by side. |
| Units | 12 mm · 10 MB | 12 мм · 10 МБ | A no-break space between number and unit. |
| Weight | ≈ 24 g · 3.9 g | ≈ 24 г · 3,9 г | Grams rounded up to 0.1, trailing .0 dropped, with ≈ where it is an estimate. |
| Percent | 62% | 62 % | Russian, Ukrainian and Belarusian put a no-break space before %. |
| Ranges | 2–14 colors | 2–14 цветов | En dash, no spaces. |
| Dates | Sep 26, 2026 | 26 сент. 2026 г. | `Intl.DateTimeFormat` with the app's language, month short. |
| Versions | 2.2.0 | 2.2.0 | The bare number, never "v2.2.0", and no word "version" beside it in a toast or a heading. A row labelled Version (the Menu's, the Feedback sheet's) shows it with the build mark, and a Production release's line reads "Release 2.2.0". |
| Bead names, sizes, catalogs, file formats | TOHO Round 11/0 · 15/0 · PNG | TOHO Round 11/0 · 15/0 · PNG | As the maker writes them; never translated, nor is openbeads.com. |

## Strings and wording decisions

The strings are in `src/i18n`, one file per area and language (`src/i18n/<locale>/<area>.ts`), and are not copied into the design system. A decision they can't show (why a wording was chosen, what was ruled out, what a term must not be called) goes in this file when it holds for every area, else in the area's file in [`copy/`](copy), made with its first decision. Approved wording that isn't built yet waits there while its ticket is open; the ticket that builds it removes it.

The areas with a file: [`account`](copy/account.md), [`canvas`](copy/canvas.md), [`convert`](copy/convert.md), [`frame`](copy/frame.md), [`homepage`](copy/homepage.md), [`panels`](copy/panels.md), [`print`](copy/print.md), [`projects`](copy/projects.md), [`reference`](copy/reference.md), [`tools`](copy/tools.md).
