# Academy: where a maker learns the app and weaving, an index of Articles and a page for each (`src/academy/AcademyPage.vue`)

Two categories: **From pattern to piece** (draw a pattern in the app, then weave it into a finished piece) and **The app** (each feature and how
it works). Strings: `src/i18n/<locale>/academy.ts`.

## Where it lives

- **Outside the editor**, in the Homepage's world: the index at `/academy/`, each Article at `/academy/<slug>/`, under the address's language folder. The slug
  is English in every language. An Article's address is what a person shares or bookmarks.
- **A preview feature until it launches:** where it is off, its Menu row is not there and its addresses are the not-found page.
- **The way in:** a row **Academy** (`academy` icon) in the Menu's Help section, above Keyboard shortcuts, in the editor's Menu and the Homepage's. It
  opens in the same tab. Not in the demo editor's Menu, nor in the Academy's own.
- **The strip:** the Homepage's ([CanvasStrip card](../CanvasStrip/README.md)), with **Open the editor** as the way back.
- **The page:** `page-ground`, one centred column at most `--academy-width`; it scrolls as a page. On a large screen nothing grows: the column stays, with the
  ground either side.

## The index

Everything shows on open, From pattern to piece first.

- **Hero:** one row: the title and its line on the left, the search field (`--academy-search-height`) on the right.
- **The filter band:** the stage path in a band on `page-ground` with a `line` edge below. It sticks under the strip, so a Stage can be changed from
  anywhere on the page. It is the only filter.
- **The stage path:** Draw, Export, Weave, Finish in one row, names only: never numbered, no count under them. Each is one button: a HandDrawn Delica and its
  name. The four are strung on one thread, all base beads; the chosen Stage's is "this one" with its ring but no marks, which would cross the button's edge.
- **Choosing a Stage:** a press chooses it, a second press chooses none. The chosen one keeps `--hover-fill` and a `line-strong` edge. The choice is in the address
  (`?stage=weave`, one history entry each), so Back returns to the one before and a shared link opens on it. Both sections then show only its Articles, and an
  app Article with no Stage hides.
- **A Stage's count is its Tooltip** and shows nowhere else. A tablet has no hover and doesn't see it; that is accepted, as the filtered grid shows the
  result.
- **Sections:** the name, a `line` rule and the count of what is shown, then one grid of cards. From pattern to piece goes in the order of the
  Stages, The app in the order of the areas (Start, Draw, Colors, Frames, Keep). No heads for a Stage or an area: with a few Articles each they left most
  of the page empty, and each card's chip says it. A section with nothing to show is left out.
- **Narrow:** the same layout at every size. Where it doesn't fit it scales down by the index's own width (type, gaps, the search field, the beads) and the
  grid goes from four columns to three and two; it never restacks and the band never unsticks. The pen's strokes keep their widths.

**Article card:** a link on `elevated` with a `line-strong` edge; hover lifts it as the library's tiles.

- **Its picture** (`--academy-card-picture`) is never the same on two cards. An Article about what the app shows has a piece of the real app, in the
  reader's theme; any other its own first Drawing, scaled to fit but never under half its size, without numbers and arrows, which would be too small to
  read. One with neither shows its icon, or a small piece of beads.
- **Under it:** the title, wrapped and never cut, then the meta line: stage and technique chips, or the area chip, and the read time. The technique
  chip is `accent-2`; **All** marks an Article for every technique.
- **Draft or Ready:** a tag for the owner's review before a release, on the card's picture and above the Article's meta line. Draft is tinted `warning`, Ready
  is `accent-2`. English only, and only on dev, a local build and the tailnet, also after the launch. An Article is a draft until its English file's front matter
  says `status: ready`.

## Search

- It filters both categories as the maker types, on titles and chips (stage, technique, area), whatever the case and accents. It narrows within the chosen Stage,
  and the stage path stays pressable.
- The matched words are `accent-strong` and underlined, so color isn't the only sign.
- The field's `close` button, or `Esc`, clears it; focus returns to the field.
- **Nothing found:** one quiet line and **Clear search** as a link button under it.

## An article

- **Back** to the index: a pill top left. It keeps the chosen Stage, as every link between the index and its Articles does.
- **Column:** at most `--academy-article-width`, paragraphs at most `--academy-prose-width`.
- **Head:** the meta line, the title in `type-serif-heading`, the lead in `muted`. An Article with no version in the reader's language is shown in English
  under a line that says so.
- **Headings** are `type-title`. In an Article with subheadings, which are `type-title`, the main ones are `type-control-2xl`, so they stand above them.
- **The bar of steps:** [ProgressBar](../ProgressBar/README.md) in its plain shell, fixed along the window's bottom, one step per main (`##`) heading. The fill follows the scroll, the
  heading being read is the current step, and a press goes to a heading and keeps it in the address (`#heading`). A `###` counts with the `##`
  above it. Fewer than two main headings: no bar. The last words and the end links scroll clear of it. On a phone it is
  the Homepage phone's bar.
- **Pictures** sit on `board` with a caption, left out where the steps beside the picture say it all.
- **Drawings** of what the app doesn't draw are [HandDrawn](../HandDrawn/README.md), and light in every theme.
- **Inline icon:** `:icon[paint] **Paint**` draws the app's icon on a small chip, so it reads as the button it stands for. It is hidden from
  screen readers, so the tool's bold name always follows it. An unknown name fails a test.
- **Links to other Articles** are written the same in every language, `[text](/academy/<slug>/#<heading>)`, with the heading's address as in the
  English Article. The page adds the reader's language folder and finds the same heading in the translation by its place, so a translation
  keeps its English Article's headings in order. A link to nothing fails a test.
- **Links to the app's pages:** a page named in a text is a link each time, `[homepage](/)`, `[editor](/app/)`,
  `[Projects library](/app/?open=saved-projects)`. A button's bold name is not a page.
- **How many demos:** the finished result on top, and at most one run, before the steps it plays. Everything else is a picture.
- **End:** **Try it in the editor** (primary), then **Back** and **Next** as two tiles with their Articles' titles, Next on the right. Try it in the
  editor keeps a copy of the Article's Project demo in the library and opens it, or just opens the editor where there is none.

### Where to look

A control that is hard to find gets a screenshot between its steps, not a demo, with the steps going on after it:
`::picture[](menu-en-{theme}.webp){circle 2@1,0.4,16,19 3@3,63,96,19}`.

- **Circles** are HandDrawn's Pen circle, at x, y, width and height in % of the picture. `2@` puts the step's number on a small disc just outside where the
  stroke starts.
- **The screenshot** is taken at 2x in both themes and shows the whole window, 768px wide, never a crop of the control alone: the reader sees where on
  the page it is. It has a `line-strong` edge in place of the `board`.

### Enlarge

- Every picture and Drawing in an Article is a button with a `zoom-in` disc at its lower right; a Drawing's stands at the column's right edge, never over
  a bead, and under the Drawing on a phone. A demo and a card's picture don't enlarge.
- It opens the [Modal](../Modal/README.md) at its `picture` size, titled with the caption, or the heading the picture stands under. Circles and numbers are
  enlarged too.
- It is shown whole, up to twice its size. Where whole would hardly be larger (a phone, an iPad in portrait) it is shown at twice its size, or its
  file's own size if that is larger, and scrolls, from the place that was pressed.

### Demo

A figure, always said with its name (bracelet demo), never "the demo" alone. It shows the editor's own parts, exactly as in the editor, never sketched.
The file beside the Article's language files decides what it plays, shared by every language; a name with neither file or with both fails a test:

- **A Project filling in** (`name.openbeads`, as the editor saves it): the Frame with a little of its Margin sheet around it, filled bead by bead
  (`--academy-demo-step`) in the order it is woven, in the page's theme. As wide as the figure, but a small Frame is drawn at 200% at most.
- **A UI run** (`name.demo.ts`): the homepage demo's editor played by the ghost hand ([Homepage card](../Homepage/README.md)), so a form, the Palette or
  Export is shown in the current UI in every language, not as a screenshot.

How each behaves:

- **Only to watch:** its body is inert, and nothing in it reaches the library, Palette, settings or Undo.
- **Plays only while on screen.** Written `::demo[name]{still}` it shows its end state, as under [reduced motion](../../interaction-and-motion.md#motion).
- **No card round it:** the figure shrinks to its Frame, centred, as a card spent most of its space on nothing.
- **One bar under it**, as wide as the figure: **Pause** (**Play** once paused or finished) and **Open editor from here**, quiet text buttons. A still demo has no Pause.
- **Open editor from here** keeps a copy of the demo's Project, a run's as it is at the press, and opens the editor on it, as on the Homepage.
- The editor's drawing code loads only on an Article with a demo.

## Bead colors: Sea glass

The one bead palette of the Academy: every bead a new or updated Article shows, in a Drawing, a demo or a picture of the app, is one of three. Nobody picks
colors per Article.

| Role | Delica 11/0 | Token | In a Drawing | In a demo or an app picture |
| --- | --- | --- | --- | --- |
| Base | DB1576, blue-green | `drawing-bead` | Most beads | The field |
| Second | DB1131, beige | `drawing-bead-second` | A second pattern color: stripes, two-color examples | The pattern's shapes |
| This one | DB235, coral | `drawing-bead-this` | The one bead the text is about: just picked up, or the next the needle goes into | The accent: a center, an edge |

- **In a demo:** a Project demo's Palette holds these codes; a run picks them from its editor's Palette.
- **Not covered:** the homepage demo and the Starters keep their own colors.
- **Known limit:** the teal is close in lightness to the other two, so fine shapes read weakly.
- **A color a beader can still buy:** never a code its maker has discontinued.

## Accessibility

- A Stage button is named by its name and its count, so its Tooltip isn't announced again; its state is `aria-pressed`. The beads and the thread are hidden.
- The search field is labelled, and the number of results is announced while searching.
- The bar's roles, names and keys are the ProgressBar card's.
- An Article shown in English on another language's page has `lang="en"`.
- A demo's figure is named for what it shows, in the page's language (`academy.demos` in `src/i18n`), no two alike; a new demo adds its name in every language.
- Every Drawing is [decoration](../../accessibility.md#screen-readers).
