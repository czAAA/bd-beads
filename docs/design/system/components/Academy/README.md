# Academy

A wiki-like place to learn, outside the editor: an index of articles in two categories, **The app** (each feature
and how it works) and **From pattern to piece** (drawing a pattern in the app, then weaving it into a finished
piece), and one page per article.

Approved 2026-12-17 (option D, Academy site, with the stage bead 3A; design ticket 1391). In the app (ticket 1392) are
its addresses, the strip, the index (1394), search (1395), the article page (1396) and the demo (1397, 1417), on dev
only until it launches (1402). Drawn at iPad landscape (1366 × 1024), dark, English; other sizes follow
`responsive.md`, the other themes follow the tokens. Strings: [`copy/academy.md`](../../copy/academy.md).

## Where it lives

- **Its own address, outside the editor**, in the Homepage's world: the index at `/academy`, each article at
  `/academy/<slug>` (`/academy/draw-a-peyote-bracelet`), under the address's language folder as the Homepage is. An
  article's address is what a person shares or bookmarks.
- **The way in:** a row **Academy** in the Menu's Help section, first, above Keyboard shortcuts, in the editor's Menu
  and in the Homepage's. It opens the Academy in the same tab, as the Homepage row does. Its icon is `academy` (a
  mortarboard). The row is there only where the Academy is on, and not in the demo editor's Menu.
- **The strip:** the Homepage's Canvas strip (Homepage card): Menu on the left, **Open the editor** as the way back.
- **The page:** `page-ground`, one column centred, at most 1120px wide, 32px in from the sides; it scrolls as a page.

## The index

The index below was signed off on 2026-12-19 as **B · Sticky filter band** (spec 1407, design ticket 1408) and is in the app (ticket 1409).

- **Everything shows on open:** every article, **From pattern to piece** first, then **The app**.
- **Hero:** one row, left-aligned. On the left, **Academy** in `type-serif-heading` at `--welcome-heading-size`
  with the line under it in `muted` (12px apart). On the right, 32px away, the search field: `field` look, 52px tall,
  at most 560px wide, placeholder **Search the Academy**. 16px under the row is the band.
- **The filter band:** the stage path in a band the page's width, on `page-ground` with a 1px `line` edge below, 4px
  in top and bottom. It sticks under the strip (`position: sticky`, top = the strip's height, above the cards), so
  a Stage can be changed from anywhere on the page. It is the only filter.
- **The stage path:** four stages in one row, equal columns, names only, no numbers: **Draw**, **Export**,
  **Weave**, **Finish** (in that order). Each stage is one button (at least 44px): its bead, then its name in
  `type-control`. There is no count under it. The beads are Delicas lying on their side, drawn by hand (HandDrawn card)
  at full size (44 × 52px box), in the Drawings' colors: every bead is a base bead, the chosen stage the "this one" bead
  with its ring (no marks: they would cross the button's edge). They are strung on one hand-drawn lavender thread
  from the first bead's hole to the last's. The thread runs 16px past the first and last bead's ends, and every bead is
  the same pen, upright. Hover is `--hover-fill` behind the stage, radius `radius-lg`.
- **Choosing a Stage:** a press chooses it. The chosen stage keeps `--hover-fill` and a 1px `line-strong` edge inside
  (`aria-pressed`). A second press chooses none; a press on another changes it. The choice is kept in the address
  (`?stage=weave`, one history entry each), so Back returns to the one before and a shared link opens on it. With a
  Stage chosen, both sections show only its articles. An app article with no Stage hides.
- **A Stage's count is its Tooltip** (`{n} articles`) and shows nowhere else. The Tooltip is the shared Tooltip
  bubble, on hover and focus, to the right of the bead, centred on the thread. On a tablet, with no hover, it isn't
  seen. The owner accepted this: the filtered grid shows the result.
- **Section heads:** the name in `type-title`, then a 1px `line` rule to the right edge, then the count of what is
  shown (`{n} articles`, `type-meta`, `muted`). Content starts 32px under the band.
- **One grid per section:** under each section head (24px) is one grid of article cards: four columns, 12px apart, three
  where the page is under 760px wide and two under 560px. **From pattern to piece** goes in the order of the Stages, then
  by `order`; **The app** in the order of the areas (Start, Draw, Colors, Frames, Keep). There are no heads for a Stage or
  an area: with one to three articles each they left most of the page empty, and each card's chip already says it.
- **Empty hides:** a section with no article under the chosen Stage (or the search) is left out.
- **Desktop** (settled at 1440 × 900 and 1920 × 1080, ticket 1394): nothing grows. The column stays 1120px, centred,
  with `page-ground` either side; the band, the stage path and the grid keep the iPad's sizes.
- **Narrow** (ticket 1409; checked at iPad portrait 768 × 1024 and phone 390): B's layout stays at every size, the hero
  row (title and line left, search right) and the sticky band with the four beads in one row. Where it doesn't fit, it
  scales down rather than restacking or unsticking, by the index's own width. Under 700px: the hero's gap 16px, the title
  2rem, the search field narrower (it gives way down to 9rem), the beads drawn at 75% (33 × 39px) with 4px between
  stages and 8px above each. Under 420px: the hero's gap 12px, the title 1.5rem, the line and the stage names in
  `type-meta`, the field down to 6rem, the beads at 60%. The page is 16px in from the sides under 600px. The
  HandDrawn card's strokes keep their widths at every scale.
- **Article card:** a link to the article, `elevated` fill, 1px `line-strong` edge, `radius-lg`, 8px in. On top a 114px picture on
  `board` (`radius-sm`), never the same on two cards (`src/academy/cardPictures.ts`): an article about what the app shows has a piece of
  the real app, in the reader's theme (`card-<slug>-light.webp` and `-dark.webp`, 560px wide, cut to 2.2 : 1); any other its own first
  Drawing, scaled to fit and never under half size, without its numbers and arrows, on the light `board` in every theme. A new article with neither shows its icon at 2.5rem in `muted`, or a small piece of beads. Under it the title in `type-control` (wraps, never cut), then the meta line in
  `type-meta-small`, `muted`: the stage chip and the technique chip for a pattern-to-piece article, the area chip for
  an app article, then `{n} min read`. Chips are 22px pills with a 1px `line-strong` edge; the technique chip is
  `accent-2`, and **All** marks an article for every technique. Hover lifts the card 2px with `elevation-float`, as
  the library's tiles do.
- **Draft or Ready:** for the owner's review before a release, a tag on each card's picture, top right 6px in, and above
  the meta line of the article's page: `type-meta-small`, `radius-full`, padding 2 8, a 1px edge. **Draft** is `ink` on
  `elevated` tinted with `warning`, its edge `warning`; **Ready** is `accent-2` on `accent-2-soft`, its edge `accent-2`.
  English only, and only on dev, a local build and the tailnet, also after the Academy launches. An article is a draft
  until its English file's front matter says `status: ready` (ticket 1525).

## Search

- Typing filters both categories at once, on titles, stages and techniques. The matched words are marked in
  `accent-strong`, underlined (the link underline tokens). Results keep their category heads and counts. A search narrows within the
  chosen Stage, and the stage path stays shown and pressable while it is on. The field's clear button (`close`, 16px) ends the search.
- **Nothing found:** one quiet line, **No articles match “{query}”.**, and **Clear search** as a link button under it.

## An article

- **Back:** **Academy** after the `chevron-left` icon, a 44px pill (1px `line-strong` edge), top left. It keeps the stage chosen on the index (`?stage=`, which the index's cards and these tiles carry in their addresses).
- **One column and the bar:** the article at most 680px, paragraphs at most 64ch, centred. Along the window's bottom
  is the ProgressBar card's bar of steps (`StepBar`, its plain shell: square, a 1px `line` hairline on top, on `box`),
  fixed there and above the iPad's home indicator: the counter, the track with a named dot per main (`##`) heading,
  Back ↑ and Next ↓. A `###` heading counts with the `##` above it. The fill and the spark follow the scroll between
  the dots, the heading being read is the ringed, named dot, and a press on a dot, Back or Next goes to that heading and
  keeps it in the address (`#heading`). Where the names collide only the current one shows; the others show on hover
  and focus, as on the Homepage. Back is off on the first heading, and Next on the last, each with its tooltip. An
  article with fewer than two `##` headings has no bar. The article's last words and its end links scroll clear of it.
  **On a phone** (under 30rem) the Homepage phone's own bar stands in its place: the heading's name, a segment per
  heading, the counter, ↑ and ↓ (no dots: eight 44px dots don't fit 320px, and a name shown on hover doesn't exist on
  touch). The bar's words are the Homepage's (**Sections**, **Back**, **Next**, **Go to {section}**).
- **Head:** the meta line (stage chip, technique chip, `{n} min read`), the title in `type-serif-heading`, the lead
  paragraph in `muted`.
- **Body:** headings in `type-title`; in an article with subheadings (`###`, `type-title`) its headings are `type-control-2xl`, 32px above; text in `type-body`. Pictures sit on `board` (`radius-sm`, 12px in) with a
  caption in `type-meta`, `muted`, left out where the steps beside the picture say it all.
- **Where to look:** a control that is hard to find gets a screenshot between its steps, not a demo:
  `::picture[](menu-en-{theme}.webp){circle 2@1,0.4,16,19 3@3,63,96,19}`. Each circle is drawn by the HandDrawn pen in
  `drawing-bead-this`, `--drawing-circle-width` (2.5px), at x, y, width, height in % of the picture; `2@` puts the step's number, a
  20px disc, just outside where the stroke starts. The screenshot is taken at 2x in both themes (`{theme}` is `light` or `dark`) and shows the
  whole window, 768px wide, never a crop of the control alone: the reader sees where on the page it is. It has a 1px `line-strong` edge and `radius-lg` in place of the `board`. The steps after it go on with their numbers.
- **Enlarge (ticket 1523):** every picture and Drawing in an Article is a button, **Enlarge picture** (`zoom-in` cursor). Its sign
  is the `zoom-in` icon, 20px, on a 32px disc (`elevated`, 1px `line-strong` edge), 8px in from the picture's bottom right corner. A
  Drawing's stands at the column's right edge, never over a bead, and under the Drawing on a phone (under 30rem). A press opens the
  Modal at its `picture` size, titled with the picture's caption, or the heading it stands under. The picture is enlarged with its circles and numbers:
  whole, up to twice its size in the article; where whole is under 1.2 times that (a phone, an iPad in portrait), at twice its size, or its file's own size if that is larger, scrolling, from the
  place that was pressed. A demo and a card's picture don't enlarge.
- **Drawings** of what the app doesn't draw (beads from the side, thread, needle, clasp,
  hands) are HandDrawn, and light in every theme: the same picture on a light sheet, never a dark version (HandDrawn card, Always light).
- **Links to other articles** are written the same in every language, `[text](/academy/<slug>/)` or
  `[text](/academy/<slug>/#<heading>)`, with the heading's address as in the target's English article (a lower-case
  slug of its title). The page puts the reader's language folder in front (`/ru/academy/<slug>/`, none for English) and
  finds the same heading in the translation by its place, so a translation keeps its English article's headings in order.
  A test fails on a link to a slug with no article or a heading the English one lacks. A target with no translation
  opens in English.
- **Links to the app's pages:** a page named in a text is a link each time, `[homepage](/)`, `[editor](/app/)`,
  `[Projects library](/app/?open=saved-projects)`, written the same in every language as above. A button's bold name is not a page.
- **Inline icon:** `:icon[name]` in a text draws the app's icon (a name from `src/components/ui/icons.ts`, as the
  Menu and toolbar use) 1em, `ink`, on a chip 1.625em square (`elevated`, 1px `line-strong` edge, `radius-sm`), so it
  reads as the button it stands for; hidden from screen readers. Write it before the tool's
  bold name with a space, `:icon[paint] **Paint**`: the name is what is read. An unknown name fails a test.
- **How many demos:** the finished result on top, and at most one run, before the steps it plays. Everything else is a picture.
- **Demo:** a figure, always said with its name (bracelet demo,
  Palette demo; never "the demo" alone). Its body is the editor's own parts, exactly as in the editor, never sketched, with one bar under it:
  **Pause** (**Play** once paused or finished) on the left, **Open editor from here** on the right (see "Bar under"). It plays only while it is on screen; with reduced motion it shows its end state, and no Pause.
  `::demo[name]{still}` shows the end state the same way for one demo, with no Pause or Play. The body is inert, only to
  watch as the homepage demo is; nothing in it reaches the library, Palette, settings or Undo. The file beside the
  article's language files decides what it plays, shared by every language: `name.openbeads` (a Project file as the
  editor saves it) is a **Project filling in**: the Frame on its Margin sheet, drawn by the editor's renderer in the
  page's theme, filled in the order the Frame is woven, as wide as the figure but a small Frame's beads at most 40px
  (zoom 200%), one bead every `--academy-demo-step` (120ms); `name.demo.ts` is a **UI run**: the homepage demo's editor
  (4:3, at least 20rem tall) played by the ghost hand on the homepage demo's own tour (fresh, the steps, a rest, again),
  so a New Project form, the Palette, a Frame or Export is shown in the current UI in every language, not as a
  screenshot. **Open editor from here**, and **Try it in the editor** on an article with a Project demo, keep a copy of
  the demo's Project (a run's, as its editor is at the press) in the library and open the editor on it, by the homepage
  demo's path. A named demo with neither file or with both fails a test. The editor's drawing code loads only on an
  article with a demo.

  **Its density, "Bar under":** approved 2026-12-20 (ticket 1421), in the app with ticket 1424. It replaces a card of
  680 × 421 for a 490 × 162 Frame, which spent most of its space on nothing:
  - **Size and place:** no card (no `elevated`, no border, no radius, no padding). The figure shrinks to its Frame and
    sits centered in the column.
  - **Frame:** the body is the Frame at the zoom it is drawn at today, cropped to the Frame plus 8px of its Margin
    sheet, with `radius-sm`. It is still the editor's own drawing, exactly as in the editor.
  - **Controls:** directly under it, with no gap, one bar: **Pause** (**Play**) on the left, **Open editor from here**
    on the right. Both are quiet text buttons: AppButton `sm`, transparent with no border, `muted`, 8px in; on hover
    `surface` and `ink`. The bar is as wide as the Frame. Its buttons keep `sm`'s 36px height, as today.
  - **No Demo chip:** the demo's name stays as the figure's accessible name.
  - **Unchanged:** playing, reduced motion, inert and Open editor from here behave as above.
  - **Other kinds (ticket 1417):** a demo that runs the editor keeps the same bar under its screen. A `{still}` demo, or
    one under reduced motion, has no Pause, so its bar holds only Open editor from here, on the right.
- **End:** **Try it in the editor** (primary), then **Back** and **Next** side by side: two tiles on `elevated`, at
  least 64px, the word in `type-meta-small`, `muted`, the article's title in `type-control`; Next on the right,
  aligned right.

## Bead colors: Sea glass

The Academy has one bead palette. Every new or updated Article uses only these three for every bead it shows: hand-drawn
Drawings, `.openbeads` demos, `.demo.ts` runs and pictures of the app with beads. Nobody picks colors per Article.

| Role | Delica 11/0 | Hex | In a Drawing | In a demo or an app picture |
| --- | --- | --- | --- | --- |
| Base | DB1576 (opaque blue-green) | `#54a5a9` | Most beads | The field |
| Second | DB1131 (opaque beige) | `#d5ab7a` | A second pattern color: stripes, two-color examples | The pattern's shapes |
| This one | DB235 (color-lined coral) | `#e86e58` | The one bead the text is about: just picked up, or the next the needle goes into | The accent: a center, an edge |

- **In a demo:** a Project demo's Project paints in these three and holds their Delica codes in its Palette; a run
  picks them from its editor's Palette.
- **Not covered:** the homepage demo and the Starters keep their own colors.
- **Known limit:** teal is close in lightness to sand (1.4:1) and to coral (1.1:1), so fine shapes read weakly.
- **Why DB235:** the coral was DB1411, which Miyuki has discontinued (its color cross-reference chart, checked
  2026-12-25). A color here must be one a beader can still buy.

Approved 2026-12-25 (ticket 1481); the demos already in the app change with ticket 1482.

## Accessibility

- A stage button is named by its name and its count ("Draw, 1 article"); the count is also its Tooltip; its bead and the thread are
  `aria-hidden`.
- The article's bar is a `nav` named **Sections**, one Tab stop with ←/→ between its controls; each dot is a button named **Go to {heading}**, the current one `aria-current="step"`. The search field is labelled **Search the Academy**; its result count
  is announced.
- Every drawing is decoration: the words beside it carry the meaning.
