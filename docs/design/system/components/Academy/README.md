# Academy

A wiki-like place to learn, outside the editor: an index of articles in two categories, **The app** (each feature
and how it works) and **From pattern to piece** (drawing a pattern in the app, then weaving it into a finished
piece), and one page per article.

Approved 2026-12-17 (option D, Academy site, with the stage bead 3A; design ticket 1391). In the app (ticket 1392) are
its addresses, the strip, the index (1394), search (1395), the article page (1396) and the live demo (1397), on dev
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

- **Hero:** centred. **Academy** in `type-serif-heading` at `--welcome-heading-size`, the line under it in `muted`,
  then the search field: `field` look, 52px tall, at most 560px wide, placeholder **Search the Academy**.
- **Section heads:** the name in `type-title`, then a 1px `line` rule to the right edge, the count (`{n} articles`,
  `type-meta`, `muted`) after it.
- **From pattern to piece**, first: the **stage path**. Four stages in one row, equal columns: **1 Draw**, **2 Export**,
  **3 Weave**, **4 Finish**. Each stage is one button (at least 44px): its bead, the name in `type-control`, its count
  under it in `type-meta`. The beads are Delicas lying on their side, drawn by hand (HandDrawn card), in `accent`,
  `accent-2`, `ink` and `muted`, strung on one hand-drawn thread from the first bead's hole to the last's. Hover is
  `--hover-fill` behind the stage, radius `radius-lg`. A press chooses the stage: it keeps `--hover-fill` and a 1px
  `line-strong` edge inside (`aria-pressed`), and its articles show as cards under the path, in The app's grid; a
  second press on it chooses none, a press on another changes it (owner's decision, 2026-12-17). The choice is kept in
  the address (`?stage=weave`, one history entry each), so Back returns to the one before and a shared link opens on
  it. A stage with no article counts 0 and shows nothing under the path. The thread runs 16px past the first and last
  bead's ends; each bead has its own fixed seed and tilt.
- **The app**, second: a grid of article cards, four columns, 12px apart. Grouped by area: Start, Draw, Colors,
  Frames, Keep, each under its name in `type-label`, `muted`; an area with no article is left out. The grid is three
  columns where the page is under 760px wide and two under 560px.
- **Desktop** (settled at 1440 × 900 and 1920 × 1080, ticket 1394): nothing grows. The column stays 1120px, centred,
  with `page-ground` either side; the stage path and the grid keep the iPad's sizes.
- **Article card:** a link to the article, `elevated` fill, 1px `line-strong` edge, `radius-lg`, 8px in. On top a 72px picture on
  `board` (`radius-sm`): an app article shows its feature's icon at 2.5rem in `muted` (its front matter's `icon`); a
  pattern-to-piece article a small piece of beads, three rows laid as its technique lays them. Under it the title in `type-control` (wraps, never cut), then the meta line in
  `type-meta-small`, `muted`: the stage chip and the technique chip for a pattern-to-piece article, the area chip for
  an app article, then `{n} min read`. Chips are 22px pills with a 1px `line-strong` edge; the technique chip is
  `accent-2`, and **All** marks an article for every technique. Hover lifts the card 2px with `elevation-float`, as
  the library's tiles do.

## Search

- Typing filters both categories at once, on titles, stages and techniques. The matched words are marked in
  `accent-strong`, underlined (the link underline tokens). Results keep their category heads and counts; the stage
  path hides while a search is on. The field's clear button (`close`, 16px) ends the search.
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
- **Body:** headings in `type-title`; text in `type-body`. Pictures sit on `board` (`radius-sm`, 12px in) with a
  caption in `type-meta`, `muted`. Drawings of what the app doesn't draw (beads from the side, thread, needle, clasp,
  hands) are HandDrawn.
- **Live demo:** a figure on `elevated`, 1px `line-strong`, `radius-lg`, 12px in. Its head holds the **Demo** chip
  and **Pause** (**Play** once paused or finished); its body is the editor's own parts, exactly as in the editor,
  never sketched; its foot **Open editor from here** (secondary). It fills one bead at a time and then stops; Play
  after the end starts it again. It plays only while it is on screen; with reduced motion it shows its end state, and
  no Pause. The body is the Frame on its Margin sheet, drawn by the editor's renderer in the page's theme, filled in
  the order the Frame is woven, as wide as the figure but a small Frame's beads at most 40px (zoom 200%), one bead
  every `--academy-demo-step` (120ms); it is inert, only to
  watch as What's inside's demo is. **Open editor from here**, and **Try it in the editor** on an article with a demo,
  keep a copy of the demo's Project in the library and open the editor on it, by What's inside's path. In the
  article's markdown a demo is `::demo[name]` on a line of its own; its Project is `name.openbeads`, a Project file
  as the editor saves it, in the article's folder beside its language files, shared by every language. The editor's
  drawing code loads only on an article with a demo.
- **End:** **Try it in the editor** (primary), then **Back** and **Next** side by side: two tiles on `elevated`, at
  least 64px, the word in `type-meta-small`, `muted`, the article's title in `type-control`; Next on the right,
  aligned right.

## Accessibility

- A stage button is named by its name and its count ("1 Draw, 4 articles"); its bead and the thread are
  `aria-hidden`.
- The article's bar is a `nav` named **Sections**, one Tab stop with ←/→ between its controls; each dot is a button named **Go to {heading}**, the current one `aria-current="step"`. The search field is labelled **Search the Academy**; its result count
  is announced.
- Every drawing is decoration: the words beside it carry the meaning.
