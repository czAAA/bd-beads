# Projects copy

The copy approved for the Projects area's strings (`projects`, `starters`, `saveBox`, `saveReminder`, `transfer`, `switchProject`, `deleteAll`, `importSwitch`: `src/i18n/en/projects.ts` and the same file of each language), ticket by ticket in the order it was approved. The rules it follows are in [`writing.md`](../writing.md). A new ticket's approved copy goes at the end of this file.

## Template copy (ticket 0493)

The gallery's section label is "Start from". A Template is a card with a name and one short description; the spec line is "width × height · Technique" and is not translated beyond the Technique's name. Product names are common nouns, so Russian, Ukrainian and Belarusian write them lowercase in a sentence and capitalized as a card name. The note under a locked side says "This side is fixed." No em dashes.

| English | Russian |
| --- | --- |
| Start from | Начать с |
| Blank canvas: Draw freely and set a Frame later. | Чистый холст: Рисуйте свободно, рамку задайте потом. |
| Gerdan: A woven collar necklace. | Гердан: Плетёное ожерелье-воротник. |
| Bracelet: A narrow band for the wrist. | Браслет: Узкая лента на запястье. |
| Earrings: A pair of drops, each a narrow strip. | Серьги: Пара подвесок, каждая узкой полосой. |
| Bag: A small purse or pouch panel. | Сумка: Небольшая сумочка или кошелёк. |
| Custom scheme: Any size, in any Technique. | Своя схема: Любой размер и любая техника. |
| Usual sizes | Обычные размеры |
| This side is fixed. | Эта сторона не меняется. |

## Starter gallery copy (ticket 0595)

The copy of the two-step Starter gallery (StarterGallery card). Option and category names are card names, capitalized; counts sit before the noun in English and after a colon in Russian where the noun would need a plural ("кругов: 10"), and take `Intl.PluralRules` where they lead a phrase ("165 бисеринок"). The section labels and the unit lines are lowercased by style.

| English | Russian |
| --- | --- |
| Starter · Each Starter is a design for one Frame, drawn at the size you set. | Шаблон · Шаблон даёт дизайн для одной рамки в том размере, который вы зададите. |
| Shapes · Earrings · Rings · Bands | Фигуры · Серьги · Кольца · Браслеты |
| {n} shapes · {n} earrings · {n} motifs | фигур: {n} · серёг: {n} · узоров: {n} |
| Triangle · Warped Square · Kite · Star · Kaleidocycle | Треугольник · Изогнутый квадрат · Воздушный змей · Звезда · Калейдоцикл |
| Straight fringe · V fringe · Long V · Looped fringe · Diamond top · Slanted fringe · Arrowhead top · Long diamond | Прямая бахрома · V-образная бахрома · Длинная V · Бахрома петлями · Верх ромбом · Скошенная бахрома · Верх стрелкой · Длинный ромб |
| Stripes · Chevrons · Diamonds · Plaid | Полосы · Шевроны · Ромбы · Клетка |
| Every Shape is woven in panels joined at seams. The design follows the size you set. | Каждая фигура сплетена из частей, соединённых швами. Дизайн подстраивается под заданный размер. |
| A brick-stitch top with a fringe of strands or loops hanging under it. The design follows the size you set. | Верх кирпичным плетением и бахрома под ним, из нитей или петель. Дизайн подстраивается под заданный размер. |
| The design follows the width and ring size you set. · The design follows the width and wrist you set. | Дизайн подстраивается под заданную ширину и размер кольца. · Дизайн подстраивается под заданную ширину и обхват запястья. |
| {n} rounds · {n} rows · part size {n} · {w} wide · eu {size} · wrist {n} cm | кругов: {n} · рядов: {n} · размер части {n} · ширина {w} · eu {size} · запястье {n} см |
| {n} beads · ≈ {n} beads · {n} beads each · {n} for the pair | {n} бисеринок · ≈ {n} бисеринок · {n} на серьгу · {n} на пару |
| ≈ US {size} | ≈ US {size} |
| Rounds · Rows · Part size · Width · Top rows · Lower rows · Body rows · Fringe length · Fringe step · Tail length · Loop drop · Ring size · Wrist | Круги · Ряды · Размер части · Ширина · Ряды верха · Нижние ряды · Средние ряды · Вид бахромы · Длина бахромы · Шаг бахромы · Длина хвоста · Спуск петель · Размер кольца · Запястье |
| from the centre · from the point · beads per arm · rounds a triangle · beads in the widest row · narrowing upward · narrowing downward · full width, between the points · beads, longest strand · beads, middle strand · beads longer toward the middle · beads lower toward the middle · beads longer, strand by strand · beads past the strands beside it · beads straight before the curve · cm, measured snug · mm round the finger | от центра · от острия · бисеринок на луч · кругов в треугольнике · бисеринок в самом широком ряду · сужаются кверху · сужаются книзу · во всю ширину, между остриями · бисеринок в самой длинной нити · бисеринок в средней нити · на столько бисеринок длиннее к середине · на столько бисеринок ниже к середине · на столько бисеринок длиннее каждая нить · на столько бисеринок ниже соседних нитей · бисеринок прямо до изгиба · см, обхват вплотную · мм по кругу пальца · размер us |
| ø {d} mm inside · {w} mm wide · {n} rows round · 1.5 cm left for the clasp | ø {d} мм внутри · ширина {w} мм · рядов по кругу: {n} · 1,5 см на застёжку |
| Create Project · Add Frame · Replace Frame | Создать проект · Добавить рамку · Заменить рамку |
| Back to Starter · Back to {category} | Назад к шаблонам · Назад: {category} |

Russian here is a proposal for review, like the section below.

## Save reminder copy (ticket 0796)

The ring at the drawing area's top-right, under Export, that offers to save a Project file (SaveReminder card). The words stay calm: they say where the work is and what keeps it, never "lost" or "deleted". "Beads since last file: {count}" is a Label: number, so no plural is needed; the button's accessible name is "Export Project file" (ticket 0859; it was "Save a copy") with the count line as its description for the same reason. `{when}` is `Intl.RelativeTimeFormat` with `numeric: "auto"` in the app's language. Every language but English and Russian is a draft, to be checked by a speaker.

| English | Русский | Українська | Polski |
|---|---|---|---|
| Export Project file (label, Tooltip name, accessible name) | Экспортировать файл проекта | Експортувати файл проєкту | Eksportuj plik projektu |
| The browser keeps your work but can clear it. A Project file stays. (Tooltip body) | Браузер хранит работу, но может её очистить. Файл проекта останется. | Браузер зберігає роботу, але може її очистити. Файл проєкту залишиться. | Przeglądarka przechowuje twoją pracę, ale może ją wyczyścić. Plik projektu zostanie. |
| Beads since last file: {count} | Бисеринок с последнего файла: {count} | Бісерин з останнього файлу: {count} | Koralików od ostatniego pliku: {count} |
| Last file: {when} · No Project file yet | Последний файл: {when} · Файла проекта ещё нет | Останній файл: {when} · Файлу проєкту ще немає | Ostatni plik: {when} · Nie ma jeszcze pliku projektu |
| Beads since last file: {count}. Export a Project file to keep them. (live region) | Бисеринок с последнего файла: {count}. Экспортируйте файл проекта, чтобы они остались. | Бісерин з останнього файлу: {count}. Експортуйте файл проєкту, щоб вони залишилися. | Koralików od ostatniego pliku: {count}. Eksportuj plik projektu, żeby je zachować. |
| Saved to Downloads: {file} · Saved where you chose: {file} · Saved into your file: {file} (toast: download, share sheet, picked or Linked file; ticket 1139) | Сохранено в «Загрузки»: {file} · Сохранено в выбранное место: {file} · Сохранено в ваш файл: {file} | Збережено в «Завантаження»: {file} · Збережено у вибране місце: {file} · Збережено у ваш файл: {file} | Zapisano w Pobranych: {file} · Zapisano w wybranym miejscu: {file} · Zapisano w Twoim pliku: {file} |
| Save Project file · Save Project file as… (the Project panel's button and its Save as, ticket 1373; everywhere else the action stays "Export Project file") | Сохранить файл проекта · Сохранить файл проекта как… | Зберегти файл проєкту · Зберегти файл проєкту як… | Zapisz plik projektu · Zapisz plik projektu jako… |
| {count} beads since the last file (the label's count, a counted word, ticket 0858; one: {count} bead since the last file) | {count} бисеринка / бисеринки / бисеринок с последнего файла | {count} бісерина / бісерини / бісерин з останнього файлу | {count} koralik / koraliki / koralików od ostatniego pliku |
| Project: {name} (the strip's Project button, its accessible name and Tooltip name, ticket 0858) | Проект: {name} | Проєкт: {name} | Projekt: {name} |
| the browser can clear your work, a file stays (the label's second line in place of the count while the Project has never had a file, ticket 0987) | браузер может очистить работу, файл останется | браузер може очистити роботу, файл залишиться | przeglądarka może wyczyścić twoją pracę, plik zostanie |

| English | Беларуская | Español | 中文 |
|---|---|---|---|
| Export Project file | Экспартаваць файл праекта | Exportar archivo de proyecto | 导出项目文件 |
| The browser keeps your work but can clear it. A Project file stays. | Браўзер захоўвае працу, але можа яе ачысціць. Файл праекта застанецца. | El navegador guarda tu trabajo, pero puede borrarlo. Un archivo de proyecto se queda. | 浏览器会保存你的作品，但可能会清除它。项目文件会一直保留。 |
| Beads since last file: {count} | Бісерын з апошняга файла: {count} | Cuentas desde el último archivo: {count} | 自上次保存文件后的珠子：{count} |
| Last file: {when} · No Project file yet | Апошні файл: {when} · Файла праекта яшчэ няма | Último archivo: {when} · Aún no hay archivo de proyecto | 上次文件：{when} · 还没有项目文件 |
| Beads since last file: {count}. Export a Project file to keep them. | Бісерын з апошняга файла: {count}. Экспартуйце файл праекта, каб яны засталіся. | Cuentas desde el último archivo: {count}. Exporta un archivo de proyecto para conservarlas. | 自上次保存文件后的珠子：{count}。导出项目文件以留住它们。 |
| Saved to Downloads: {file} · Saved where you chose: {file} · Saved into your file: {file} | Захавана ў «Спампоўкі»: {file} · Захавана ў выбранае месца: {file} · Захавана ў ваш файл: {file} | Guardado en Descargas: {file} · Guardado donde elegiste: {file} · Guardado en tu archivo: {file} | 已保存到“下载”：{file} · 已保存到你选择的位置：{file} · 已保存到你的文件：{file} |
| Save Project file · Save Project file as… | Захаваць файл праекта · Захаваць файл праекта як… | Guardar archivo de proyecto · Guardar archivo de proyecto como… | 保存项目文件 · 项目文件另存为… |
| {count} beads since the last file | {count} бісерынка / бісерынкі / бісерынак з апошняга файла | {count} cuenta / cuentas / de cuentas desde el último archivo | 自上次文件后 {count} 颗珠子 |
| Project: {name} | Праект: {name} | Proyecto: {name} | 项目：{name} |
| the browser can clear your work, a file stays | браўзер можа ачысціць працу, файл застанецца | el navegador puede borrar tu trabajo, un archivo se queda | 浏览器可能清除作品，文件会一直保留 |

## Project file copy (ticket 0859)

The file that holds a Project has one name, **Project file**: "Export Project file" takes it out of the app and "Open Project file" brings it in, in every button, row, dialog and toast; the row for every Project takes the same words. "Export" is the PNG and the PDF only. Every file that reaches the device, Project file, PNG or PDF, says so in one toast naming it (Message card); a file that won't open says what it is and what to do (ImportResult card). English follows the audit (F-05-08, F-05-14, F-05-15, F-02-08); the other languages are proposals for review with the build. Russian, Ukrainian, Belarusian, Spanish and Polish say "all" without "Projects" in the row for every Project («Сохранить всё в файл проекта», "Guardar todo en un archivo de proyecto"), so it stays one line on a 320px phone.

| English | Русский | Українська | Беларуская | 中文 | Español | Polski |
|---|---|---|---|---|---|---|
| Open Project file (Projects library row, the empty Canvas's icon) | Открыть файл проекта | Відкрити файл проєкту | Адкрыць файл праекта | 打开项目文件 | Abrir archivo de proyecto | Otwórz plik projektu |
| Save all Projects to a Project file (Projects library row) | Сохранить всё в файл проекта | Зберегти все у файл проєкту | Захаваць усё ў файл праекта | 将所有项目保存到项目文件 | Guardar todo en un archivo de proyecto | Zapisz wszystko w pliku projektu |
| Projects added: {count} (Open's result) | Проектов добавлено: {count} | Проєктів додано: {count} | Праектаў дададзена: {count} | 已添加的项目：{count} | Proyectos añadidos: {count} | Dodane projekty: {count} |
| This isn't a Project file. Choose a file ending in .openbeads. | Это не файл проекта. Выберите файл, который заканчивается на .openbeads. | Це не файл проєкту. Виберіть файл, що закінчується на .openbeads. | Гэта не файл праекта. Выберыце файл, які заканчваецца на .openbeads. | 这不是项目文件。请选择以 .openbeads 结尾的文件。 | Esto no es un archivo de proyecto. Elige un archivo que termine en .openbeads. | To nie jest plik projektu. Wybierz plik z końcówką .openbeads. |
| This is a picture. Use Convert image to turn it into beads. | Это картинка. Чтобы превратить её в бисер, воспользуйтесь «Из картинки». | Це картинка. Щоб перетворити її на бісер, скористайтеся «З картинки». | Гэта малюнак. Каб ператварыць яго ў бісер, скарыстайцеся «З малюнка». | 这是一张图片。用“转换图片”把它变成珠子。 | Esto es una imagen. Usa Convertir imagen para convertirla en cuentas. | To jest obraz. Użyj „Konwertuj obraz”, aby zamienić go na koraliki. |
| This Project file is damaged and can't be opened. | Этот файл проекта повреждён, его не удаётся открыть. | Цей файл проєкту пошкоджено, його не вдається відкрити. | Гэты файл праекта пашкоджаны, яго не ўдаецца адкрыць. | 此项目文件已损坏，无法打开。 | Este archivo de proyecto está dañado y no se puede abrir. | Ten plik projektu jest uszkodzony i nie da się go otworzyć. |
| Couldn’t import: {names}. Import each file on its own to see why. (several files at once, ticket 1474) | Не удалось импортировать: {names}. Импортируйте каждый файл отдельно, чтобы узнать причину. | Не вдалося імпортувати: {names}. Імпортуйте кожен файл окремо, щоб дізнатися причину. | Не ўдалося імпартаваць: {names}. Імпартуйце кожны файл асобна, каб даведацца прычыну. | 无法导入：{names}。请单独导入每个文件以查看原因。 | No se pudo importar: {names}. Importa cada archivo por separado para ver el motivo. | Nie udało się zaimportować: {names}. Zaimportuj każdy plik osobno, aby zobaczyć przyczynę. |
| Saved to Downloads: {file} (the one saved-file toast, by its route, ticket 1139: a download; it replaces PNG ready, PDF ready and File ready) | Сохранено в «Загрузки»: {file} | Збережено в «Завантаження»: {file} | Захавана ў «Спампоўкі»: {file} | 已保存到“下载”：{file} | Guardado en Descargas: {file} | Zapisano w Pobranych: {file} |
| Saved where you chose: {file} (the share sheet) | Сохранено в выбранное место: {file} | Збережено у вибране місце: {file} | Захавана ў выбранае месца: {file} | 已保存到你选择的位置：{file} | Guardado donde elegiste: {file} | Zapisano w wybranym miejscu: {file} |
| Saved into your file: {file} (written into a picked or Linked file) | Сохранено в ваш файл: {file} | Збережено у ваш файл: {file} | Захавана ў ваш файл: {file} | 已保存到你的文件：{file} | Guardado en tu archivo: {file} | Zapisano w Twoim pliku: {file} |
| Ready to save: {file} · Save (a share that needs a fresh tap) | Готов к сохранению: {file} · Сохранить | Готовий до збереження: {file} · Зберегти | Гатовы да захавання: {file} · Захаваць | 可以保存：{file} · 保存 | Listo para guardar: {file} · Guardar | Gotowy do zapisania: {file} · Zapisz |
| Make one with New Project, open one from the Projects library, or open a Project file. (empty Canvas) | Создайте его кнопкой «Новый проект», откройте проект из библиотеки проектов или из файла проекта. | Створіть його кнопкою «Новий проєкт», відкрийте проєкт із бібліотеки проєктів або з файлу проєкту. | Стварыце яго кнопкай «Новы праект», адкрыйце праект з бібліятэкі праектаў або з файла праекта. | 用“新建项目”创建一个，从项目库打开一个，或打开项目文件。 | Crea uno con Nuevo proyecto, abre uno de la biblioteca de proyectos o abre un archivo de proyecto. | Utwórz projekt przyciskiem Nowy projekt, otwórz projekt z biblioteki projektów albo z pliku projektu. |
| Couldn't save in this browser. Your latest change is only on screen. Free up space in the browser, or export a Project file to keep it. (notice; its button is Export Project file) | Не удалось сохранить в этом браузере. Последние изменения есть только на экране. Освободите место в браузере или экспортируйте файл проекта, чтобы не потерять изменения. | Не вдалося зберегти в цьому браузері. Останні зміни є лише на екрані. Звільніть місце в браузері або експортуйте файл проєкту, щоб не втратити зміни. | Не атрымалася захаваць у гэтым браўзеры. Апошнія змены ёсць толькі на экране. Вызваліце месца ў браўзеры або экспартуйце файл праекта, каб не страціць змены. | 无法保存到此浏览器。你最近的修改只在屏幕上。请释放浏览器空间，或导出项目文件以保留修改。 | No se pudo guardar en este navegador. Tu último cambio solo está en pantalla. Libera espacio en el navegador o exporta un archivo de proyecto para conservarlo. | Nie udało się zapisać w tej przeglądarce. Twoja ostatnia zmiana jest tylko na ekranie. Zwolnij miejsce w przeglądarce albo wyeksportuj plik projektu, żeby jej nie stracić. |
| … Export them to a Project file if you want to keep copies. (Delete all Projects?) | … Экспортируйте их в файл проекта, если хотите оставить копии. | … Експортуйте їх у файл проєкту, якщо хочете залишити копії. | … Экспартуйце іх у файл праекта, калі хочаце пакінуць копіі. | … 如需保留副本，请将它们导出到项目文件。 | … Expórtalos a un archivo de proyecto si quieres conservar copias. | … Wyeksportuj je do pliku projektu, jeśli chcesz zachować kopie. |

## Library actions copy (ticket 0860)

Opening and switching Projects say what happened and ask only when something can be lost. A Project file whose name the library already holds comes in under the next free number, so no two rows share a name, and the question after Open says so in one sentence. It asks whether to open what came in: the name in the title, a plain "Open" and "Cancel", as a 40-character name doesn't fit a button. A pick in the Projects library opens at once; "Switch Project?" is asked only while the last save failed (its message is the import question's "not saved" one). English follows the audit (F-05-10, F-05-11, F-05-12); the other languages are proposals for review with the build.

| English | Русский | Українська | Беларуская | 中文 | Español | Polski |
|---|---|---|---|---|---|---|
| Open “{imported}”? (the question after Open Project file, with a Project open) | Открыть «{imported}»? | Відкрити «{imported}»? | Адкрыць «{imported}»? | 打开“{imported}”？ | ¿Abrir “{imported}”? | Otworzyć „{imported}”? |
| “{imported}” is now in the Projects library. Your progress on “{current}” is saved. | Проект «{imported}» добавлен в библиотеку проектов. Ваш прогресс в проекте «{current}» сохранён. | Проєкт «{imported}» додано до бібліотеки проєктів. Ваш прогрес у проєкті «{current}» збережено. | Праект «{imported}» дададзены ў бібліятэку праектаў. Ваш прагрэс у праекце «{current}» захаваны. | “{imported}”已添加到项目库。你在“{current}”中的进度已保存。 | “{imported}” está ahora en la biblioteca de proyectos. Tu avance en “{current}” está guardado. | Dodano „{imported}” do biblioteki projektów. Twój postęp w „{current}” jest zapisany. |
| “{taken}” is already in the Projects library, so the file came in as “{imported}”. | «{taken}» уже есть в библиотеке проектов, поэтому файл добавлен как «{imported}». | «{taken}» уже є в бібліотеці проєктів, тому файл додано як «{imported}». | «{taken}» ужо ёсць у бібліятэцы праектаў, таму файл дададзены як «{imported}». | 项目库中已有“{taken}”，因此该文件以“{imported}”的名称添加。 | “{taken}” ya está en la biblioteca de proyectos, así que el archivo entró como “{imported}”. | „{taken}” jest już w bibliotece projektów, więc plik dodano jako „{imported}”. |
| {count} Projects are now in the Projects library. Your progress on “{current}” is saved. | Добавлено проектов в библиотеку: {count}. Ваш прогресс в проекте «{current}» сохранён. | Додано проєктів до бібліотеки: {count}. Ваш прогрес у проєкті «{current}» збережено. | Дададзена праектаў у бібліятэку: {count}. Ваш прагрэс у праекце «{current}» захаваны. | 已向项目库添加 {count} 个项目。你在“{current}”中的进度已保存。 | Se añadieron {count} proyectos a la biblioteca de proyectos. Tu avance en “{current}” está guardado. | Dodano projekty do biblioteki: {count}. Twój postęp w „{current}” jest zapisany. |
| {count} Projects are now in the Projects library. Names already in the library got the next free number. | Добавлено проектов в библиотеку: {count}. Названия, которые уже были заняты, получили следующий свободный номер. | Додано проєктів до бібліотеки: {count}. Назви, які вже були зайняті, отримали наступний вільний номер. | Дададзена праектаў у бібліятэку: {count}. Назвы, якія ўжо былі занятыя, атрымалі наступны вольны нумар. | 已向项目库添加 {count} 个项目。已被占用的名称获得了下一个可用编号。 | Se añadieron {count} proyectos a la biblioteca de proyectos. Los nombres que ya estaban recibieron el siguiente número libre. | Dodano projekty do biblioteki: {count}. Nazwy, które już były zajęte, dostały następny wolny numer. |
| Open · Cancel (its buttons) | Открыть · Отмена | Відкрити · Скасувати | Адкрыць · Скасаваць | 打开 · 取消 | Abrir · Cancelar | Otwórz · Anuluj |
| Now in “{name}”. (the toast after a pick in the Projects library under 1024px, where the strip shows no name, ticket 0986) | Теперь открыт «{name}». | Тепер відкрито «{name}». | Цяпер адкрыты «{name}». | 现在打开的是“{name}”。 | Ahora estás en “{name}”. | Teraz otwarty jest „{name}”. |

## Kaleidocycle face copy (ticket 0876)

A Kaleidocycle's Frame is one of the piece's four faces, six of its 24 triangles. The Starter card, the setup's estimate, Beads needed and the Word chart say so, and give the face's count with the whole piece's beside it. What the counts cover (the triangles only) and that another face is a Frame of its own sit behind an Info button beside the counts. English is the ticket's; the other languages are proposals for review with the build.

| English | Русский | Українська | Беларуская | 中文 | Español | Polski |
|---|---|---|---|---|---|---|
| one face of {faces}: {parts} of {total} triangles (the face line on the card and in the setup) | одна грань из {faces}: {parts} из {total} треугольников | одна грань із {faces}: {parts} із {total} трикутників | адна грань з {faces}: {parts} з {total} трохвугольнікаў | {faces} 面之一：{total} 个三角形中的 {parts} 个 | una cara de {faces}: {parts} de {total} triángulos | jedna ściana z {faces}: {parts} z {total} trójkątów |
| {count} beads a face (its count) | {count} на грань | {count} на грань | {count} на грань | 每面 {count} 颗 | {count} por cara | {count} na ścianę |
| {count} for the whole piece (the whole piece's, in the setup) | {count} на всё изделие | {count} на весь виріб | {count} на ўвесь выраб | 整件 {count} 颗 | {count} la pieza entera | {count} na całą pracę |
| What the counts cover (the Info button's name) | Что входит в подсчёт | Що входить у підрахунок | Што ўваходзіць у падлік | 计数包括哪些 | Qué cuentan las cifras | Co obejmuje liczenie |
| A Kaleidocycle is {total} triangles, {faces} faces of {parts}, and this Frame is one face. The whole piece counts every face beaded like this one. To give another face its own design, make a Frame for it. Only the triangles are counted, not the edge, tip or hinge beads. (the Info button's body) | Калейдоцикл собирается из {total} треугольников: {faces} грани по {parts}. Эта рамка показывает одну грань. Всё изделие считается так, будто каждая грань сплетена как эта. Чтобы дать другой грани свой дизайн, сделайте для неё отдельную рамку. Считаются только треугольники, без бисеринок края, кончиков и шарниров. | Калейдоцикл складається з {total} трикутників: {faces} грані по {parts}. Ця рамка показує одну грань. Увесь виріб рахується так, ніби кожну грань сплетено як цю. Щоб дати іншій грані власний дизайн, зробіть для неї окрему рамку. Рахуються лише трикутники, без бісерин краю, кінчиків і шарнірів. | Калейдацыкл складаецца з {total} трохвугольнікаў: {faces} грані па {parts}. Гэтая рамка паказвае адну грань. Увесь выраб лічыцца так, быццам кожная грань сплецена як гэтая. Каб даць іншай грані свой дызайн, зрабіце для яе асобную рамку. Лічацца толькі трохвугольнікі, без бісерын краю, кончыкаў і шарніраў. | 万花筒环由 {total} 个三角形组成，共 {faces} 面，每面 {parts} 个。此边框是其中一面。整件按每一面都像这一面来计算。若要给另一面单独的图案，请为它新建一个边框。只计三角形，不含边缘、尖端和铰链处的珠子。 | Un caleidociclo tiene {total} triángulos, {faces} caras de {parts}, y este marco es una cara. La pieza entera cuenta cada cara tejida como esta. Para dar a otra cara su propio diseño, haz un marco para ella. Solo se cuentan los triángulos, no las cuentas del borde, de las puntas ni de las bisagras. | Kalejdocykl to {total} trójkątów: {faces} ściany po {parts}. Ta ramka to jedna ściana. Cała praca liczy każdą ścianę wyplecioną tak jak ta. Aby dać innej ścianie własny wzór, zrób dla niej osobną ramkę. Liczone są tylko trójkąty, bez koralików brzegu, czubków i zawiasów. |
| These counts are one face of {faces}. Whole piece: {count} (under Beads needed) | Это подсчёт для одной грани из {faces}. Всё изделие: {count} | Це підрахунок для однієї грані з {faces}. Увесь виріб: {count} | Гэта падлік для адной грані з {faces}. Увесь выраб: {count} | 这些是 {faces} 面中一面的数量。整件：{count} | Estas cifras son de una cara de {faces}. Pieza entera: {count} | To liczby dla jednej ściany z {faces}. Cała praca: {count} |
| This chart is one face: {parts} of the Kaleidocycle's {total} triangles. Make a Frame for each other face to chart its design. (a note of the Word chart) | Эта схема показывает одну грань: {parts} из {total} треугольников калейдоцикла. Для каждой другой грани сделайте свою рамку. | Ця схема показує одну грань: {parts} із {total} трикутників калейдоцикла. Для кожної іншої грані зробіть свою рамку. | Гэтая схема паказвае адну грань: {parts} з {total} трохвугольнікаў калейдацыкла. Для кожнай іншай грані зрабіце сваю рамку. | 此图样只是一面：万花筒环 {total} 个三角形中的 {parts} 个。其他每一面请各建一个边框。 | Este esquema es una cara: {parts} de los {total} triángulos del caleidociclo. Haz un marco para cada una de las otras caras. | Ten schemat to jedna ściana: {parts} z {total} trójkątów kalejdocyklu. Dla każdej innej ściany zrób osobną ramkę. |

## Star front and back copy (ticket 0875)

A Star's Frame is its finished face, and its back is beaded as the face's mirror, so its counts are the whole star: each face bead twice, the five tip beads once. The setup's estimate and the Starter card say so after the count, and Beads needed says so under its rows. English is the ticket's; the other languages are proposals for review with the build.

| English | Русский | Українська | Беларуская | 中文 | Español | Polski |
|---|---|---|---|---|---|---|
| {count} beads, front and back (the count on the card and in the setup) | {count} бисеринок на обе стороны | {count} бісерин на обидва боки | {count} бісерынак на абодва бакі | 正反两面共 {count} 颗珠子 | {count} cuentas, anverso y reverso | {count} koralików, przód i tył |
| These counts are the whole star, front and back. (under Beads needed) | Это подсчёт для всей звезды, на обе стороны. | Це підрахунок для всієї зірки, на обидва боки. | Гэта падлік для ўсёй зоркі, на абодва бакі. | 这些是整颗星星正反两面的数量。 | Estas cifras son de la estrella entera, anverso y reverso. | To liczby dla całej gwiazdy, przód i tył. |

## Kaleidocycle joins and the whole piece's beads (ticket 0877)

A Kaleidocycle's Row progress ends with the joins of the Kali Primer, named in its words: Strip, Tetra, Mirror pair, Hinge Pins, ring. A triangle of the face is zipped into its Strip of four and closed into a Tetra; the face's triangles are hinged in Mirror pairs, laced with Hinge Pins; the three ring joins are named by the two Mirror pairs each joins, never by a gap, since they are made on triangles of other faces. Beads needed and the setup's estimate count the beads of the joins: the whole piece's count is the face's Bead (triangles, Edge Beads, Hinge Beads), and the 15/0s, another bead size, get their own count as "15/0: {count}". "15/0" is a bead size, written as the maker writes it, never translated. The 0876 rows "These counts are one face of {faces}. Whole piece: {count}" and the Info body's last sentence ("Only the triangles are counted, …") are replaced by the rows below. English is the ticket's; the other languages are proposals for review with the build.

| English | Русский | Українська | Беларуская | 中文 | Español | Polski |
|---|---|---|---|---|---|---|
| Strip and Tetra {parts} (a triangle's join step) | Полоса и тетраэдр {parts} | Смуга й тетраедр {parts} | Паласа і тэтраэдр {parts} | 条带与四面体 {parts} | Tira y tetraedro {parts} | Pasek i czworościan {parts} |
| Mirror pair {parts}, Hinge Pins (a hinged gap's join step) | Зеркальная пара {parts}, штифты шарнира | Дзеркальна пара {parts}, шпильки шарніра | Люстраная пара {parts}, шпількі шарніра | 镜像对 {parts}，铰链销 | Par espejo {parts}, pasadores de bisagra | Para lustrzana {parts}, sworznie zawiasu |
| Ring: pairs {first} and {second} (a ring join step) | Кольцо: пары {first} и {second} | Кільце: пари {first} і {second} | Кальцо: пары {first} і {second} | 环：{first} 对与 {second} 对 | Anillo: pares {first} y {second} | Pierścień: pary {first} i {second} |
| These counts are one face of {faces}. Whole piece: {count} · 15/0: {small} (under Beads needed) | Это подсчёт для одной грани из {faces}. Всё изделие: {count} · 15/0: {small} | Це підрахунок для однієї грані з {faces}. Увесь виріб: {count} · 15/0: {small} | Гэта падлік для адной грані з {faces}. Увесь выраб: {count} · 15/0: {small} | 这些是 {faces} 面中一面的数量。整件：{count} · 15/0：{small} | Estas cifras son de una cara de {faces}. Pieza entera: {count} · 15/0: {small} | To liczby dla jednej ściany z {faces}. Cała praca: {count} · 15/0: {small} |
| 15/0: {count} (the setup's estimate, after the whole piece) | 15/0: {count} | 15/0: {count} | 15/0: {count} | 15/0：{count} | 15/0: {count} | 15/0: {count} |
| Triangles (a whole-piece line) | Треугольники | Трикутники | Трохвугольнікі | 三角形 | Triángulos | Trójkąty |
| Edge Beads | Бисеринки края | Бісерини краю | Бісерыны краю | 边缘珠 | Cuentas del borde | Koraliki brzegu |
| Hinge Beads | Бисеринки шарниров | Бісерини шарнірів | Бісерыны шарніраў | 铰链珠 | Cuentas de bisagra | Koraliki zawiasów |
| Triangle Tips (shown "Triangle Tips · 15/0") | Кончики треугольников | Кінчики трикутників | Кончыкі трохвугольнікаў | 三角形尖端 | Puntas de triángulo | Czubki trójkątów |
| Hinge Pins (shown "Hinge Pins · 15/0") | Штифты шарниров | Шпильки шарнірів | Шпількі шарніраў | 铰链销 | Pasadores de bisagra | Sworznie zawiasów |
| The whole piece also counts the beads that join the triangles: Edge Beads, Hinge Beads, and the 15/0 Triangle Tips and Hinge Pins. (the Info body's last sentence) | Всё изделие учитывает и бисер соединений: бисеринки края, бисеринки шарниров, а также 15/0 на кончиках треугольников и штифты шарниров. | Увесь виріб ураховує й бісер з’єднань: бісерини краю, бісерини шарнірів, а також 15/0 на кінчиках трикутників і шпильки шарнірів. | Увесь выраб улічвае і бісер злучэнняў: бісерыны краю, бісерыны шарніраў, а таксама 15/0 на кончыках трохвугольнікаў і шпількі шарніраў. | 整件还计入连接三角形的珠子：边缘珠、铰链珠，以及三角形尖端和铰链销用的 15/0。 | La pieza entera cuenta también las cuentas que unen los triángulos: las del borde, las de las bisagras y las 15/0 de las puntas y de los pasadores de bisagra. | Cała praca liczy też koraliki łączeń: koraliki brzegu, koraliki zawiasów oraz 15/0 na czubkach trójkątów i sworznie zawiasów. |

## Shelf copy (tickets 1285, 1286)

The other five languages are written in ticket 1285.

| English | Russian |
| --- | --- |
| Search Projects and Motifs | Поиск по проектам и мотивам |
| Projects · Shelf · Motif | Проекты · Полка · Мотив |
| project · project · open | проект · проект · открыт |
| No Motifs yet · Select beads on the Canvas, then tap Add to Shelf. | Мотивов пока нет · Выделите бисер на холсте и нажмите «На полку». |
| Nothing named “{query}” | Ничего с названием «{query}» не найдено |
| {technique} is full: 10 of 10 Motifs. Delete one to add another. | {technique}: полка заполнена, 10 из 10 мотивов. Удалите один, чтобы добавить новый. |
| Move up · Move down · Drag to move · Rename · Delete | Выше · Ниже · Перетащить · Переименовать · Удалить |
| {width} × {height} beads · saved {date} | {width} × {height} бисеринок · сохранён {date} |
| Add to Shelf | На полку |
| {technique} is full: 10 of 10 Motifs. Delete one from the Shelf first. | {technique}: полка заполнена, 10 из 10 мотивов. Сначала удалите один с полки. |
| Add to Shelf takes up to 40,000 beads. | На полку помещается не больше 40 000 бисеринок. |
| Select drawn beads to add them to the Shelf. | Выделите нарисованный бисер, чтобы положить его на полку. |
| {name} is on the Shelf. | «{name}» теперь на полке. |
| Tap the Canvas to place “{name}”. Pick a tool to stop. | Нажмите на холст, чтобы поставить «{name}». Выберите инструмент, чтобы закончить. |
| Colors changed to the closest {catalog} ones: {swaps}. | Цвета заменены на ближайшие из {catalog}: {swaps}. |
| This file has a Shelf too | В файле тоже есть полка |
| The file’s Shelf has Motifs: {file}. Yours has: {mine}. Take imported replaces yours. | Мотивов на полке из файла: {file}. На вашей: {mine}. «Взять из файла» заменит вашу полку. |
| Keep mine · Take imported · Merge | Оставить мою · Взять из файла · Объединить |
| Shelves merged. · Shelves merged. Didn’t fit: {names}. | Полки объединены. · Полки объединены. Не поместились: {names}. |
| Motif {number} | Мотив {number} |
| The Shelf couldn’t be saved on this device. | Не удалось сохранить полку на этом устройстве. |
| This Motif is already first. | Этот мотив уже первый. |
| This Motif is already last. | Этот мотив уже последний. |
| Clear the search to reorder Motifs. | Очистите поиск, чтобы менять порядок мотивов. |

## Projects library page copy (ticket 1312)

Approved 2026-12-06 with the ProjectsLibrary card; the huge-Project warning (ticket 1317), Select mode (ticket 1320), the rest not yet. "Open Project file" becomes "Import file" everywhere; "Import" is no longer a word to avoid for bringing a file in. Sizes take a no-break space before the unit ("48.2 MB" / «48,2 МБ»). The other app languages are written in ticket 1312.

| English | Russian |
| --- | --- |
| Import file | Импортировать файл |
| Export library | Сохранить библиотеку в файл |
| Kept by this browser | Хранится в этом браузере |
| Stored only in browser | Хранится только в браузере |
| Safari clears data from sites you haven’t used in a while. Export library to keep a copy. | Safari стирает данные сайтов, которыми вы давно не пользовались. Экспортируйте библиотеку, чтобы осталась копия. |
| Projects · Shelf · Recently deleted | Проекты · Полка · Недавно удалённые |
| Last edited · Created · Name · Size | Последние изменения · Дата создания · Название · Размер |
| Newest first · Oldest first · A to Z · Z to A · Biggest first · Smallest first (the order arrow, ticket 1349) | Сначала новые · Сначала старые · От А до Я · От Я до А · Сначала большие · Сначала маленькие |
| Turns the order around. | Меняет порядок на обратный. |
| All | Все |
| Select · Done | Выбрать · Готово |
| project · in editor · project · in another tab | проект · в редакторе · проект · в другой вкладке |
| edited {time} ago | изменён {time} назад |
| Created {date} · Last edited {date} · {pieces} · {frames} · by {maker} | Создан {date} · Изменён {date} · {pieces} · {frames} · {maker} |
| Duplicate | Дублировать |
| Linked file: {file} | Связанный файл: {file} |
| {count} selected · {size} | Выбрано: {count} · {size} |
| Export as file | Сохранить в файл |
| Recently deleted | Недавно удалённые |
| Deleted Projects and Motifs stay here for 7 days, then are deleted for good. | Удалённые проекты и мотивы хранятся здесь 7 дней, потом удаляются насовсем. |
| Empty · Restore · Delete now | Очистить · Восстановить · Удалить сейчас |
| deleted {time} ago · {days} days left | удалён {time} назад · осталось дней: {days} |
| “{name}” moved to Recently deleted. · Undo | «{name}» перемещён в недавно удалённые. · Отменить |
| {count} Projects moved to Recently deleted. · Undo (Select mode's Delete; the bar's Delete reads Delete) | {count} проекта перемещены в недавно удалённые. · Отменить |
| Project · Motif (Recently deleted's kind) | Проект · Мотив |
| {technique} is full: 10 of 10 Motifs. “{name}” stays in Recently deleted. | {technique}: полка заполнена, 10 из 10 мотивов. «{name}» остаётся в недавно удалённых. |
| This browser is short of room for your Projects. | В этом браузере мало места для ваших проектов. |
| Empty Recently deleted · {size} | Очистить недавно удалённые · {size} |
| Save to file & delete | Сохранить в файл и удалить |
| Pick a Technique, a Bead and a size. | Выберите технику, бисер и размер. |
| A Project, library or Motif file (.openbeads). | Файл проекта, библиотеки или мотива (.openbeads). |
| A picture into a bead pattern, in up to {max} colors. | Картинка в схему для бисера, до {max} цветов. |
| {count} beads · added {date} · {size} | Бисерин: {count} · добавлен {date} · {size} |
| {count} beads changed in the last year | Бисеринок изменено за год: {count} |
| No beads changed yet. Each day you draw shows here. | Пока ничего не изменено. Здесь появится каждый день, когда вы рисуете. |
| Show days · Hide days | Показать дни · Скрыть дни |
| Last year | Последний год |
| Counts the beads painted, filled, erased or pasted each day, in every Project. Kept in this browser and in library files. | Считает бисеринки, нарисованные, залитые, стёртые или вставленные за день, во всех проектах. Хранится в этом браузере и в файлах библиотеки. |
| {count} beads on {day} · {projects} | Бисеринок: {count}, {day} · {projects} |
| {count} beads on {day} (a day whose Projects are all deleted since) | Бисеринок: {count}, {day} |
| No beads on {day} | Нет бисеринок, {day} |
| Less · More | Меньше · Больше |
| {count} beads that day | Бисеринок за день: {count} |
| Activity map (the region's name and the Info button's label) | Карта активности |
| Year (the year chips' group name) | Год |
| Show every day, not {day} (the picked day chip's accessible name) | Показать все дни, не только {day} |
| Drop to import | Отпустите, чтобы импортировать |
| Project, library or Motif file (.openbeads) | Файл проекта, библиотеки или мотива (.openbeads) |
| Imported “{name}” to Projects. {count} Motifs added to the Shelf. · Open | «{name}» добавлен в проекты. Мотивов добавлено на полку: {count}. · Открыть |
| Over 250,000 beads in a layer | Больше 250 000 бисерин в слое |
| A layer has over 250,000 beads, so Fill and piece counts don’t work there. Select a part of up to 40,000 beads, add it to the Shelf and use Make Project there to move it out. (ticket 1348) | В слое больше 250 000 бисеринок, поэтому заливка и подсчёт частей там не работают. Выделите часть до 40 000 бисеринок, положите её «На полку» и вынесите там кнопкой «Сделать проектом». |
| A Project holds up to 2,000,000 beads. Select fewer. | В проекте не больше 2 000 000 бисеринок. Выделите меньше. |
| Select drawn beads to make a Project of them. | Выделите нарисованный бисер, чтобы сделать из него проект. |

### Project rows (ticket 1315)

In the app: "project · in editor", "project · in another tab", Sort ("Sort" as its name, the four orders), "All" and "Technique" (the filter's group name), "edited {time} ago" ({time} the largest whole unit, a minute at least: "3 days"), the details Tooltip ("Created {created} · Last edited {edited} · {pieces} · {frames}", then " · by {maker}" when a maker is set; a sealed Project shows its two dates), "{count} frame(s)", "Linked file: {file}", "Duplicate" and its toast "Duplicated as “{name}”" with Open. Written in all seven languages in `src/i18n/<locale>/projects.ts`; the toast and "Sort" are new words, not from ticket 1312's table.

### Library size and storage (ticket 1319)

In the app: the rail's Library size read out as "Library size: {size}" (new, for screen readers), and the Info's label is "Stored only in browser". "Empty Recently deleted · {size}" is followed by the Button "Empty"; a Project's offer reads "{name} · {size} · edited {time} ago". The Motif tag's line is "{count} bead(s) · added {date} · {size}"; Russian, Ukrainian, Belarusian, Polish, Spanish and Chinese use their label-first forms ("Бисеринок: {count} · добавлен {date} · {size}"). Written in all seven languages in `src/i18n/<locale>/projects.ts`.
