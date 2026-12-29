# Homepage: the front door for a new visitor, at the main address (`src/homepage/HomePage.vue`)

A single introductory page outside the editor, with the editor's tokens and voice, drawn lighter. No marketing phrases and no
screenshots: whatever it shows of the app is the app's own parts. How the app builds it is in [`docs/homepage.md`](../../../../homepage.md). Strings:
`src/i18n/<locale>/homepage.ts`.

## The box

- **One canvas box, like the editor's:** in the middle of the page, as tall as the screen, square corners, at most `--homepage-box-width` wide; a narrower
  screen gives it its whole width. The page beside it is `page-ground`. The strip is on top, the bar of steps at the foot.
- **Its drawing area is plain** Canvas background, with no position marks: the page is not a Canvas, and marks made it busy behind Welcome's cuff.
- **One section at a time:** Welcome, What's inside, the coffee screen, the plans. The old one slides up, shrinks a little and fades while the next rises,
  over `--section-turn`. The box never moves and the page never scrolls.
- **A larger screen shows the same layout, bigger:** the box and its sections grow by `--homepage-scale`, from the 1440 × 900 screen they are made to
  fit, up to a limit. The strip and the bar keep the editor's size, so nothing jumps on the way into it. No section has a big-screen layout of its own:
  a two-column Welcome is too noisy.
- **Every section** has one widest width, centred, but What's inside, which takes the box's whole width. No footer.
- **Zoom** scales the sections from 75% to 200% in the editor's steps, remembered on the device; Fit is 100%. The layout is made again for the width the
  zoom leaves, so text reflows and nothing scrolls sideways. Not on a phone.
- **The strip** is the editor's ([CanvasStrip card](../CanvasStrip/README.md), The Homepage). Its Menu is the editor's too, with the device's settings, Help and
  the account, but none of the settings of an open Project; its library lists the maker's Projects, and picking one opens the editor on it. New Project,
  Convert image and Sign in open the editor there.

### Scrolling

- **One scroll, one section.** A wheel, trackpad, swipe or key turns the page on the first scroll, however short; a first scroll that did nothing read as
  broken. The rest of that gesture, its momentum too, turns nothing. A new push in it or a scroll the other way does.
- **A section stays a while** (as long as its turn) before a scroll, swipe or held key turns it again. A jump of several sections turns once.
- **A section taller than its room scrolls inside itself first.** Reaching its end turns nothing; the next scroll does.
- **A swipe** turns when it goes further up or down than sideways, over the demo too, which is most of its section and only to watch.
- **Keys:** Page Up and Down, Space, the arrows, Home and End work from wherever the focus is; the page takes focus when it opens. Not in a text field, a list or
  slider the arrows move in, or the demo; Space not on a button; none while the Menu or a dialog is open.
- **The nudge:** the scroll bar is hidden, so a first visitor who does nothing for a moment on Welcome sees the section lift and settle once while
  Next's arrow dips (`--nudge-lift`, `--nudge-fade`, `--nudge-length`, `--nudge-dip`). Once per device, and never once the maker has scrolled or
  turned the page. Any other press or key holds it off for the visit.
- **More below:** a pill on the foot of a section that scrolls further, over a short fade of the ground, shown only while there is more (the
  `--more-below-*` values). It takes no room of its own. A press scrolls the section on, never turns the page.

### The bar of steps

[ProgressBar](../ProgressBar/README.md), with a step per section in the page's order, named by the section's own heading; Welcome's is a sentence, so its step is
"Welcome". Nothing counts the steps by hand. Next is secondary, as the page's one primary button is the way into the editor. On a phone its own bar takes the
place: the way in as the main button between ↑ and ↓.

### The way in

- **A new visitor:** Make your first Project (primary). **With Projects saved:** Open the editor (primary) and Projects library with their count; the count is
  left out where the library can't be opened.
- **Make your first Project** asks nothing: it makes the Project on New Project's presets and opens it, ready to paint.
- **Where the strip is narrow** Projects library shows its icon and count; its name stays for screen readers.
- It is in the strip, but on Welcome it is the section's own, never both.

## Rolling slogan

- **The brand, not copy:** **open** in `ink`, then a word in `accent-strong` set straight after it, so it first reads **openbeads**. The same lowercase English words in
  every language, in `tagline` at `--strip-slogan-size`.
- **It plays once, on arrival:** it holds (`--slogan-hold`), the words roll through a one-line slot (`--slogan-roll`) and it rests on openbeads. Then nothing in the strip
  moves again: no motion runs past 5 seconds with no way to pause it.
- **open never moves:** the slot is as wide as the longest word, so short words leave room at the right.
- A page opened hidden plays it when first shown; hidden while it plays, it rests at once. Under reduced motion it stays openbeads.

## Welcome

A calm way in before the demo, which was too much to meet first. Straight on the page, with no tile round it, and it fits whole from 1440 × 900 in every language.

- **The heading** says how many techniques the app works in and the line under it names them. Both come from the app's own list, never typed, so a new Technique shows up.
- **The way in** beside **Start from a ready design** (secondary, a new visitor's only), as `2xl` buttons where both fit on one row, else `xl`, one under the other only where
  neither fits.
- **The cuff being woven:** a peacock cuff in peyote, drawn as the editor draws a Frame with Row progress on: the same renderer, rulers, marks and Row progress strip,
  so a change to how peyote is woven or counted shows here too. It has no margin sheet, and no needle at the current pass: room for one would draw the cuff
  smaller.
  - It is as big as the room allows; on a short screen it stops at `--welcome-piece-least-width` and the section scrolls.
  - **It weaves by itself**, a pass every `--welcome-cuff-step` up to `--welcome-cuff-passes`, rests for `--welcome-cuff-hold` and starts again: the one thing that moves on
    Welcome. Only while Welcome is shown, and it goes on from where it was.
  - **It can be tried:** Back a row and Row done work as in the editor; the first press ends the weaving by itself for the visit. The keys stay the page's.
  - It is not a saved Project, and nothing done to it is stored.
- **Four promises** under a hairline: free, start from a picture, count and weave, export. Two by two where narrower, then one under another. Never "for now" or "later"
  beside the word free.

## What's inside

A demo of the editor plays a tour of 14 rows, shown as four chapters: Draw, Start from something, Real bead colors, Weave and keep. Fourteen tabs were too many; the caption
says which row is playing.

### The list and the band

- **Beside the demo** where there is room (`--inside-list-width`): the heading, the chapters, the caption, then Pause and Open editor from here. Elsewhere the same parts sit in a
  band over it; chapters that don't fit scroll sideways, the playing one into view.
- **A chapter** is a button with its icon. The one playing is lit: icon in `accent-strong`, name in `ink`, an `accent` bar at its edge. A press plays it from its first row,
  even while paused. On touch it is `panel-row-touch` tall, as the chapters touch each other. Its first rows' work is there already: every row before it is applied at once, so Weave and keep shows the finished cuff.
- **The caption** is the playing row's icon, name, place and line. It always keeps the tallest caption's height, so the demo never changes size as the tour plays.
- **Pause** stops the tour where it is and becomes **Play**, which goes on from the start of that row. The button keeps the wider word's width.
- **Open editor from here** copies the demo's Project as it is at the press into the maker's library, its picture included, under a free name, and opens the editor on it with the
  same beads in view at the same size. Never the demo's other Projects, nor what the ghost has open.
- **Expand**, in the demo's strip while the list is beside it, gives the demo the whole width and puts the list in the band; **Collapse** puts it back. Only on a press and only for this visit. The change is at
  once and the row starts again; a paused tour stays paused.

### The demo editor

- **The editor's own parts at their own size,** never a picture or a copy. A frame (`--inside-frame-edge`, `--inside-frame-shadow`) makes it a window onto the editor,
  not the page's own canvas. It is at least `--inside-main-least-height` tall; on a shorter screen the section scrolls so that all of it can be seen.
- **Marked as a demo:** a **Demo** tag in the strip, in every language and at every width, as early testers took it for their own Project.
- **Its own Project,** never saved and never touching the maker's Projects, settings, Palette or Undo. Its library lists the demo's own Projects, never the maker's, and its Menu leaves out
  language, theme and settings, so nothing in it changes the app. Its reference picture is drawn by the app, never a photograph.
- **Only to watch.** Letting a visitor draw in it made it a second, throwaway editor. All of it but Expand is `inert`: no hover, Tooltip or focus, and a press closes nothing the
  ghost has open. A wheel or swipe over it is the page's.
- **A press is answered:** strangers took a dead demo for a frozen page. The first one in it draws nothing and stops nothing, but makes Open editor from here primary and
  moves the focus to it. It stays lit for the visit.

### Its view

Set once before anything is drawn, and again only on Expand or Collapse, so nothing zooms or moves by itself. It fits the cuff's Frame with 4 beads either side across nine tenths of the drawing area, no
taller than keeps the sheet clear of the Tool pill, with as much room above. No cap on the zoom, so a large screen shows larger beads. The ring's band is drawn in the
same view.

### The ghost

- **A pointer that is not the maker's:** a white system arrow (`--ghost-fill`, `--ghost-edge`) that moves as a hand would (`--ghost-move`) and leaves a ripple at each press (`--ghost-ripple`).
  Calm: one thing moves at a time, nothing flashes, and nothing appears that the ghost didn't make.
- **Everything it does is seen.** Before a press or a rest it waits for the control to stop moving, scrolls it into sight with `--ghost-room` round it, and moves onto the middle of the
  part that shows. On a control in a panel, menu or dialog it rests `--ghost-pause` first. If the control moves it follows.
- **A Selection's drag** grows bead by bead behind it (`--ghost-drag`) and stays whole a while (`--ghost-drag-hold`).
- It is drawn above the editor's menus. The Radial toolbox it opens stands in the demo's box, never over the page, and so does every panel, which scrolls inside itself.

### The tour

It starts a moment after the section first shows and starts again on an empty Canvas after the last row. It plays only while the section is shown and the page is visible; coming back starts it from the first row, unless
the maker paused it. A step that can't be done skips to the next row. What each row shows:

1. **Canvas and Frame:** a peacock feather's eye painted on the open Canvas, then a Selection round the band becomes the Frame, and two Fills color its ground.
2. **Techniques:** loom, brick stitch and back to peyote from the sheet's Technique chip.
3. **Project editing:** three beads painted, then Undo.
4. **Tools at the pointer:** the Radial toolbox both ways, by a hold and by a right click: a color picked, beads painted and undone.
5. **Mirror:** the whole Frame in Repeat; the eye drawn once lands in every strip.
6. **Convert image:** a picture of its own as far as the converter's Color by color step, then left. Nothing is made.
7. **Starters:** the mirror closed, the ring Starter picked, and it lands where the band was.
8. **Reference image:** a Selection for a cuff in place of the ring, the Reference image fitted to it, and the start of one eye traced by hand. Then the rest of the feather appears at once: a
   whole trace took over a minute.
9. **Colors built in:** a color picked from the catalog and painted into each eye. The code must not be an opaque one the Palette already holds as a family color, or its row reads In Palette and
   can't be picked.
10. **Letters:** each color's letter on its beads.
11. **Row progress:** Row done on the first rows only; the cuff has too many to show them all.
12. **Beads needed:** the Frame's settings, opened on it.
13. **Exports:** the Export panel, resting on PDF. Nothing is opened or downloaded.
14. **Saved Projects:** the library's list.

## Coffee screen

The ask and the promises. The app never names the donation service or uses its logo or colors. Only **Buy me a coffee** opens its page.

### The pattern sheet

Off a phone the screen is a printed openbeads pattern, on `canvas`: a loom chart of a cup of coffee, and beside it the ask and a legend in which each promise is one of the chart's colors.

- **Edges are `line-strong`,** as in dark `panel` and `panel-line` are the color of the page's ground and wouldn't be seen. Crop marks in `field-line` stand outside the corners.
- **The chart's size** in the title line is counted from its map, never typed. It is still and does nothing when pointed at or pressed: a cup that was a link would be pressed by
  accident.
- **The colors:** the cup `accent` with its shaded side `cup-shade`, the saucer `ink` with its underside `body`, the steam `muted`, the coffee and the thin steam `faint`, the table's edge `accent-2`.
- **The legend** has exactly one promise for each color: a bead swatch, an icon and a name. No bead counts: how many beads a color has says nothing about its promise.
- **Pointing at a promise** dims every bead but its color's, and fades nothing else. It goes by the pointer that came, not a `hover` media query, which an iPad with a trackpad or Pencil may
  answer as touch. A finger changes nothing: the legend is plain text, and no row takes focus.
- **Never a money goal:** no bead is filled, dimmed or counted toward a target, and there is no goal, supporter count or sum.
- **The last row:** What's new, then **Open source code** and **Send feedback**, whose Tooltips hold their lines.
- **Narrower:** one column, the chart over the words and the legend in two columns, then one.
- **High contrast:** the saucer and its underside read as one; the legend's names still tell them apart.

### What's new

A row that opens in place: its name, the maker's Version and the day of the newest note.

- **Closed each time the screen is shown,** nothing remembered. "Update ready"'s What's new ([Message card](../Message/README.md)) lands on it open and in view.
- **Open:** a block for the notes that share a first and second number, newest first, headed by the highest Version in it and its newest day. Its rows are New, then Changed, then Fixed, each a
  [KindLabel](../KindLabel/README.md) and a line, in one grid so every label stands in one column. A Production release is a line above the blocks it released. **Every change** opens the
  changelog.
- **What waits for Reload:** when a newer Build waits and says what it brings, one box stands on top, dashed as things not here yet are drawn, with the chip **Arrives with Reload**
  (`--whats-new-arrives-edge`) and **Reload**, the toast's own action. No box when what waits brings no note or can't be learned. The closed row keeps the Version the maker is on.
- **What it holds:** the notes since the last two Production releases, in the language shown, read when it first opens; without a network they come from the device. While they can't be
  read it shows only Every change.

## Plans

Named **Three ways to use it**, or **Free to use** for a new visitor, whose first visit shouldn't end on Coming soon.

- **A new visitor** sees what is free and nothing else: no tile, no Free account, no Pro. The words and the way in are on one ground, the whole free list, in What's inside's chapters, on another. An
  Info button alone says what an account and Pro are for: no line in sight says "later" beside free. The three plans come once a Project is saved.
- **No account:** an `ink` edge, a hand-drawn "you are here" note where the three stand side by side, the way in and the free list.
- **Free account:** a plain tile; **Create free account** opens the editor on Sign in, or on the Account section where the device is signed in.
- **Pro is switched off:** nobody knows yet what it will hold, so it lists nothing and its line says only what it builds on. Dashed edge, every word `subtle`, its button off, and a **Coming soon** stamp (`--coming-soon-width`,
  `--coming-soon-tilt`).
- **Narrower** the tiles scroll sideways, one and a bit in view.
- **The free list** is what the app does free, in its own words. Its counts and names come from the app, never typed, so a new Technique or Starter shows up. It ends with "More on the way".
- **It grows with the section's scroll:** the No account tile starts with as many whole rows as fit, at least `--free-start-rows`, the rest faded at its foot (`--free-fade`). Scrolling grows it
  (`--free-growth`) until it is whole, and back. No window or scroll bar of its own. The whole list is always there for screen readers and keys. Reduced motion changes nothing: it follows the scroll.

## On a phone

- The phone's bar holds the way in, so no section has its own button for it. Each section but the last ends with a line, "Next · " and the next one's name.
- **Welcome:** the cuff as wide as the page, the promises as a grouped list.
- **What's inside** has no editor and no tour: the 14 rows as one grouped list, nothing to press.
- **Coffee:** no sheet. A band with a small cup and its steam (`--coffee-steam`), the ask and the button; then the promises as a list, without Keyboard shortcuts, as a phone has no
  keyboard to speak of; then Open source code, Send feedback and What's new.
- **Plans** stand one under another, No account first, with "you are here" and Coming soon as chips. The free list shows its first rows and **Show all**; no fade and no growing.
- **In the strip** the slogan gives way, never a button.

## Decoration

Two faint X1 marks in `accent` stand on the page beside the box (`--homepage-mark-large`, `--homepage-mark-small`), behind it, and drift a little as the sections turn. The plans' note is the page's only
drawing by hand: no bead drawings or notes beside the column, and the Academy's drawing style ([HandDrawn card](../HandDrawn/README.md)) stays out.

### Winter charms

From 19 November to 13 January by the device's date, small bead pieces and three marks take the place of the two.

- **The pieces** are nine, in [`winter-charms.json`](winter-charms.json) with their layouts, which the app reads. Each is a Project drawn by the Project renderer, never a picture file: its beads only, on no ground, in
  the theme shown. Star and Tree are loom, as brick stitch's shifted rows made both jagged; the rest are brick stitch.
- **The arranged layout:** ten, five a side, each at its own angle, as finished pieces land on a table. The same on every visit, and it keeps its shape on any screen, as places are shares of the room. Each lies whole on the ground, `--winter-charm-clear` off the
  box and the screen's edge; one that doesn't fit shrinks to a point, then is left out.
- **The small layout,** where the page beside the box is under `--winter-charm-room`: five small ones across the box's edge (`--winter-charm-edge-clear`, `--winter-charm-reach`). They stay off
  the strip and the bar but may lie over a section's content, the demo included. They are drawn above the box, so they fade away while the Menu or a dialog is open. One that would be under
  `--winter-charm-least-bead` a bead is left out.
- They drift with the marks (`--winter-charm-drift`); nothing else about them moves.

## Into the editor

- **Every way in carries the box across,** so the editor reads as the same box opening up. The section, the marks and the page round the box fade first; then the box, with its strip and its plain
  drawing area, grows into the editor's (`--homepage-opening`) while the editor's own parts fade in.
- The content is never stretched, the corners are drawn, not scaled, and the box is never empty. The strip and the ground are the Homepage's own, so the language, theme and zoom are right before
  the editor's code runs.
- **Only this way in moves.** A reload, reduced motion, or a browser without View Transitions: the editor simply opens. An editor slow to start gives the box up for the Loading splash.

## Accessibility

- **Reduced motion** ([the rule](../../interaction-and-motion.md#motion)): sections swap without sliding, the marks and charms stand still, no nudge. The cuff doesn't weave by itself: it shows a few passes done and its buttons still step it. The tour has no ghost, no loop and no Pause: it shows
  the end of a row, and a press on the lit chapter shows the end of its next one, so every row can be seen. The coffee cup's steam stands still.
- **The slogan** has one stable label, "openbeads"; its rolling words are hidden.
- **The cuff** is an image named with its counter's words; a pass is announced after a press, never while it weaves by itself.
- **The demo** is a named region whose insides are hidden. The caption is not a live region, as it would speak every few seconds; a chapter is described by its rows' names, and the one
  playing is `aria-current`. The ghost never takes the page's focus: only the maker's own press in the demo moves it.
- **The promises** are one list, each its name and its line, though the sheet shows only the name. The chart, its title line and the swatches are hidden.
- **What's new** is one button that says whether it is open. **The stamp** is an image named "Coming soon", and Pro's tile is `aria-disabled`.
- Marks, charms, notes and icons are hidden and never take focus.
