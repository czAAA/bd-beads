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

The Project panel's Colors used and the column headings it shares with Beads needed (ProjectPanel and BeadsNeeded cards), then each row's name. A row that has been replaced takes Convert image's existing row name, "{hex} to {name}, {count} beads", with the old color's name first. "Replace" (the third heading) and "Replace {name}" (the row's button) are in `colors.md`; "Show all colors ({count})" is an existing string. The last two rows are what the weight's Info says (ticket 1492): in the Project panel, then for one Bead, in a Frame's Beads needed and Convert image's last step. The other languages are proposals for review with the build.

| English | Русский | Українська | Беларуская | 中文 | Español | Polski |
|---|---|---|---|---|---|---|
| Beads needed (the Project panel's row) | Нужно бисера | Потрібно бісеру | Патрэбна бісеру | 所需珠子 | Cuentas necesarias | Potrzebne koraliki |
| Color (column heading) | Цвет | Колір | Колер | 颜色 | Color | Kolor |
| Beads (column heading; the app's own) | Бисеринок | Бісерин | Бісерын | 珠子数 | Cuentas | Koraliki |
| {name}, {count} bead (one) | {name}, {count} бисеринка | {name}, {count} бісерина | {name}, {count} бісерынка | — | {name}, {count} cuenta | {name}, {count} koralik |
| {name}, {count} beads (few) | {name}, {count} бисеринки | {name}, {count} бісерини | {name}, {count} бісерынкі | — | — | {name}, {count} koraliki |
| {name}, {count} beads (many) | {name}, {count} бисеринок | {name}, {count} бісерин | {name}, {count} бісерынак | — | {name}, {count} de cuentas | {name}, {count} koralików |
| {name}, {count} beads (other) | {name}, {count} бисеринки | {name}, {count} бісерини | {name}, {count} бісерынкі | {name}，{count} 颗 | {name}, {count} cuentas | {name}, {count} koralika |
| An estimate, not an exact weight. It is each color's bead count × the average weight of its Bead, on the Canvas and in every Frame. The averages are from the makers' beads per kilogram, or from seller listings where the maker gives none. Real beads vary by color and finish. | Это оценка, а не точный вес. Вес = число бисеринок каждого цвета × средний вес одной бисеринки, на холсте и во всех рамках. Среднее взято из числа бисеринок на килограмм у производителя, а где он его не даёт, из объявлений продавцов. Бисер разных цветов и покрытий весит по-разному. | Це оцінка, а не точна вага. Вага = кількість бісерин кожного кольору × середня вага однієї бісерини, на полотні та в усіх рамках. Середнє взято з кількості бісерин на кілограм у виробника, а де він її не дає, з оголошень продавців. Бісер різних кольорів і покриттів важить по-різному. | Гэта ацэнка, а не дакладная вага. Вага = колькасць бісерын кожнага колеру × сярэдняя вага адной бісерыны, на палатне і ва ўсіх рамках. Сярэдняе ўзята з колькасці бісерын на кілаграм у вытворцы, а дзе ён яе не дае, з абвестак прадаўцоў. Бісер розных колераў і пакрыццяў важыць па-рознаму. | 这是估算值，不是准确重量。计算方法是每种颜色的珠子数量 × 每颗珠子的平均重量，包括画布和所有边框。平均值来自厂家公布的每公斤颗数，厂家未公布时来自卖家的商品信息。实际的珠子会因颜色和表面处理而有差异。 | Es una estimación, no un peso exacto. Es el número de cuentas de cada color × el peso medio de una cuenta, en el lienzo y en todos los marcos. Los promedios salen de las cuentas por kilo que publica el fabricante, o de anuncios de vendedores si el fabricante no lo da. Las cuentas reales varían según el color y el acabado. | To szacunek, a nie dokładna waga. To liczba koralików każdego koloru × średnia waga jednego koralika, na płótnie i we wszystkich ramkach. Średnie pochodzą z liczby koralików na kilogram podanej przez producenta, a gdy jej nie podaje, z ofert sprzedawców. Prawdziwe koraliki różnią się zależnie od koloru i wykończenia. |
| An estimate, not an exact weight. It is bead count × about {grams} g per bead. The average is from the maker's beads per kilogram, or from seller listings where the maker gives none. Real beads vary by color and finish. | Это оценка, а не точный вес. Вес = число бисеринок × около {grams} г. Среднее взято из числа бисеринок на килограмм у производителя, а где он его не даёт, из объявлений продавцов. Бисер разных цветов и покрытий весит по-разному. | Це оцінка, а не точна вага. Вага = кількість бісерин × близько {grams} г. Середнє взято з кількості бісерин на кілограм у виробника, а де він її не дає, з оголошень продавців. Бісер різних кольорів і покриттів важить по-різному. | Гэта ацэнка, а не дакладная вага. Вага = колькасць бісерын × каля {grams} г. Сярэдняе ўзята з колькасці бісерын на кілаграм у вытворцы, а дзе ён яе не дае, з абвестак прадаўцоў. Бісер розных колераў і пакрыццяў важыць па-рознаму. | 这是估算值，不是准确重量。计算方法是珠子数量 × 每颗约 {grams} 克。该平均值来自厂家公布的每公斤颗数，厂家未公布时来自卖家的商品信息。实际的珠子会因颜色和表面处理而有差异。 | Es una estimación, no un peso exacto. Es el número de cuentas × unos {grams} g por cuenta. El promedio sale de las cuentas por kilo que publica el fabricante, o de anuncios de vendedores si el fabricante no lo da. Las cuentas reales varían según el color y el acabado. | To szacunek, a nie dokładna waga. To liczba koralików × około {grams} g na koralik. Średnia pochodzi z liczby koralików na kilogram podanej przez producenta, a gdy jej nie podaje, z ofert sprzedawców. Prawdziwe koraliki różnią się zależnie od koloru i wykończenia. |
