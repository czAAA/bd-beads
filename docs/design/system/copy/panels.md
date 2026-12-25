# Panels copy

The copy approved for the Panels area's strings (`panels`, `techniques`, `weaveSettings`, `layerSettings`: `src/i18n/en/panels.ts` and the same file of each language), ticket by ticket in the order it was approved. The rules it follows are in [`writing.md`](../writing.md). A new ticket's approved copy goes at the end of this file.

## Menu and Project (spec 0440)

Product nouns are capitalized in English ("New Project", "Saved Projects", "Delete this Project"); the Russian is lowercase.

| English | Русский |
|---|---|
| Menu · Project · Projects · New Project · Import · Export all · Saved Projects · Delete all Projects | Меню · Проект · Проекты · Новый проект · Импорт · Экспортировать все · Сохранённые проекты · Удалить все проекты |
| Preferences · Language · Theme · Tools position · Input · Pen · Mouse | Настройки · Язык · Тема · Положение инструментов · Ввод · Перо · Мышь |
| Left · Top · Right · Bottom · Light · Dark · Match device · High contrast | Слева · Сверху · Справа · Снизу · Светлая · Тёмная · Как на устройстве · Высокий контраст |
| Help · Keyboard shortcuts · Homepage · About · Source code · Version | Справка · Сочетания клавиш · Главная · О приложении · Исходный код · Версия |
| Count app opens · What counting opens does · Once a day the app tells openbeads it was opened, with its version and nothing that says who you are. · Your browser asks sites not to track it, so the app counts nothing. (ticket 1209) | Считать открытия · Что делает подсчёт открытий · Раз в день приложение сообщает openbeads, что его открыли: только версию, ничего о том, кто вы. · Ваш браузер просит сайты не отслеживать его, поэтому приложение ничего не считает. |
| Rename {name} · Technique · Bead: · Replace bead · Canvas | Переименовать «{name}» · Техника · Бисер: · Заменить бисер · Холст |
| saved · this device · unsaved changes · Not saved. {reason} · Try again | сохранено · на этом устройстве · есть несохранённые изменения · Не сохранено. {reason} · Повторить |
| Save Project · Export · PNG · PDF · Project file | Сохранить проект · Экспорт · PNG · PDF · Файл проекта |
| Name on exports · Your name · Printed on this Project's PDF and PNG exports. | Имя на экспорте · Ваше имя · Печатается на PDF и PNG этого проекта. |
| Delete all Projects? · Every Project moves to Recently deleted and is deleted for good after 7 days. Export them to a Project file if you want to keep copies. · Clear this Project | Удалить все проекты? · Все проекты переместятся в недавно удалённые и через 7 дней будут удалены насовсем. Экспортируйте их в файл проекта, если хотите оставить копии. · Очистить этот проект |
| Delete this Project · Move this Project to Recently deleted. · Move every Project to Recently deleted. | Удалить этот проект · Переместить этот проект в недавно удалённые. · Переместить все проекты в недавно удалённые. |
| A Project needs a name. · Enter saves · Escape cancels | У проекта должно быть название. · Enter сохраняет · Esc отменяет |
| The Canvas stays white in high contrast. | В режиме высокой контрастности холст остаётся белым. |

Russian here is a proposal for review. The Technique explanation in Project is the app's existing note.

## Panels redesign (tickets 0553 to 0555)

`.openbeads` is named wherever a project file is read or written (Open Project file, Save all Projects to a Project file, Export Project file, the file picker's Tooltip, the error for a file that isn't one). The file has one name, "Project file": "Export Project file" out and "Open Project file" in, never Import, Export, Save a copy or File ready (ticket 0859; Project file copy). The `project`, `frame`, `name:` and `maker:` labels are lowercased by style in every language, like the section labels; `project` and `frame` are section headers, so they take no colon (ticket 0853).

| English | Русский |
|---|---|
| Projects library · Open Project file · Save all Projects to a Project file · Delete all Projects | Библиотека проектов · Открыть файл проекта · Сохранить всё в файл проекта · Удалить все проекты |
| No Projects yet · Projects you make are kept in this browser. Open a Project file to bring one in. | Проектов пока нет · Проекты хранятся в этом браузере. Откройте файл проекта, чтобы добавить проект. |
| {n} pieces · Frame {w} × {h} beads | Частей: {n} · Рамка {w} × {h} бисеринок |
| Writing hand · Right · Left · Buy me a coffee | Рабочая рука · Правая · Левая · Угостить кофе |
| Project · name: · maker: · Add your name for exports · Change the maker's name | проект · название: · автор: · Добавьте имя для экспорта · Изменить имя автора |
| Saved in this browser · Not saved yet · Saved in openbeads cloud · Not in openbeads cloud: sign in to sync | Сохранено в этом браузере · Ещё не сохранено · Сохранено в облаке openbeads · Не в облаке openbeads: войдите, чтобы синхронизировать |
| Brand · Type · Size | Бренд · Тип · Размер |
| Project file · Picture · Printable chart · Clear all beads · Delete Project | Файл проекта · Картинка · Схема для печати · Очистить все бисеринки · Удалить проект |
| Frame · Name this Frame · Rename Frame · Frame from template · Fit a Frame to the drawing · A Frame sets the size, the exports and the bead count. | рамка · Назовите рамку · Переименовать рамку · Рамка из шаблона · Рамка по рисунку · Рамка задаёт размер, экспорт и подсчёт бисеринок. |
| Estimated size · An estimate. · Rows are marked done. Reset progress to change the size. · Show all colors ({n}) | Примерный размер · Это оценка. · Ряды отмечены как готовые. Сбросьте прогресс, чтобы изменить размер. · Показать все цвета ({n}) |
| Stone · Pebble · Slate | Камень · Галька · Сланец |

Russian here is a proposal for review; the other five languages follow it in the app change.

## Layer settings copy (ticket 0670)

The one section that sets a layer (LayerSettings card). Its controls keep their names (Technique, Drop, Brand, Type, Size, Canvas color, Frame background); two words are new, and the Replace bead? choice of layer ("Where to replace the bead", Frame, Canvas) is gone.

| English | Русский | Українська | Беларуская | 中文 | Español | Polski |
|---|---|---|---|---|---|---|
| Settings (the Frame panel's section) | Настройки | Налаштування | Налады | 设置 | Ajustes | Ustawienia |
| Background (the heading over the picker) | Фон | Фон | Фон | 背景 | Fondo | Tło |

"Bead" over the pickers is the Project panel's existing section word.

## Keep Projects copy (tickets 0839, 0936)

The browser is asked at the first Project file or export with no question of the app's first (ticket 0936; the Keep note and its "The browser didn't agree" Message were dropped). Its yes is said back (Message card); a no says nothing, as the Save reminder already carries the advice. The Menu row states the browser's answer as a fact, with the reason behind an Info button (MenuPanel card).

| English | Русский | Українська | Беларуская | 中文 | Español | Polski |
|---|---|---|---|---|---|---|
| This browser will keep your Projects. (toast) | Этот браузер будет хранить ваши проекты. | Цей браузер зберігатиме ваші проєкти. | Гэты браўзер будзе захоўваць вашы праекты. | 此浏览器会保留你的项目。 | Este navegador conservará tus proyectos. | Ta przeglądarka zachowa Twoje projekty. |

English follows the audit's proposal (UX-019); the other languages are proposals for review with the build.

## Frame stays copy (ticket 0935)

The Project panel's canvas section says which layer it sets while a Frame is on the Canvas, and the toast after a change there that leaves the Frame on another Technique or Bead (Message card). `{canvas}` and `{frame}` are a Technique's name or a Bead's label.

| English | Русский | Українська | Беларуская | 中文 | Español | Polski |
|---|---|---|---|---|---|---|
| Canvas, outside the Frame (section header) | Холст вне рамки | Полотно поза рамкою | Палатно па-за рамкай | 画布（边框之外） | Lienzo, fuera del marco | Płótno poza ramką |
| The Canvas is {canvas} now. The Frame stays {frame}. (toast) | Холст теперь: {canvas}. Рамка остаётся: {frame}. | Полотно тепер: {canvas}. Рамка лишається: {frame}. | Палатно цяпер: {canvas}. Рамка застаецца: {frame}. | 画布现在是{canvas}，边框仍是{frame}。 | El lienzo ahora es {canvas}. El marco sigue en {frame}. | Płótno to teraz: {canvas}. Ramka zostaje: {frame}. |
| Change the Frame too (its first action) | Изменить и рамку | Змінити й рамку | Змяніць і рамку | 边框也一起改 | Cambiar también el marco | Zmień też ramkę |
| Open Frame (its second action) | Открыть рамку | Відкрити рамку | Адкрыць рамку | 打开边框 | Abrir marco | Otwórz ramkę |

English follows the audit's proposal (UX-018); the other languages are proposals for review with the build.


## Colors used and Beads needed's rows (ticket 1469, approved 2026-12-24, in the app since tickets 1470 and 1471)

The Project panel's Colors used and the column headings it shares with Beads needed (ProjectPanel and BeadsNeeded cards), then each row's name. A row that has been replaced takes Convert image's existing row name, "{hex} to {name}, {count} beads", with the old color's name first. "Replace" (the third heading) and "Replace {name}" (the row's button) are in `colors.md`; "Show all colors ({count})" is an existing string. The other languages are proposals for review with the build.

| English | Русский | Українська | Беларуская | 中文 | Español | Polski |
|---|---|---|---|---|---|---|
| Beads needed (the Project panel's row; "Colors used" before ticket 1491) | Нужно бисера | Потрібно бісеру | Патрэбна бісеру | 所需珠子 | Cuentas necesarias | Potrzebne koraliki |
| Color (column heading) | Цвет | Колір | Колер | 颜色 | Color | Kolor |
| Beads (column heading; the app's own) | Бисеринок | Бісерин | Бісерын | 珠子数 | Cuentas | Koraliki |
| {name}, {count} bead (one) | {name}, {count} бисеринка | {name}, {count} бісерина | {name}, {count} бісерынка | — | {name}, {count} cuenta | {name}, {count} koralik |
| {name}, {count} beads (few) | {name}, {count} бисеринки | {name}, {count} бісерини | {name}, {count} бісерынкі | — | — | {name}, {count} koraliki |
| {name}, {count} beads (many) | {name}, {count} бисеринок | {name}, {count} бісерин | {name}, {count} бісерынак | — | {name}, {count} de cuentas | {name}, {count} koralików |
| {name}, {count} beads (other) | {name}, {count} бисеринки | {name}, {count} бісерини | {name}, {count} бісерынкі | {name}，{count} 颗 | {name}, {count} cuentas | {name}, {count} koralika |
