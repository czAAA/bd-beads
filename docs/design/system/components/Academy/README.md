# Academy

A wiki-like place to learn, outside the editor: an index of articles in two categories, **The app** (each feature
and how it works) and **From pattern to piece** (drawing a pattern in the app, then weaving it into a finished
piece), and one page per article.

Approved 2026-12-17 (option D, Academy site, with the stage bead 3A; design ticket 1391). In the app (ticket 1392) are
its addresses, the strip and a plain list of the articles, on dev only until it launches (1402); not yet built: the
index (1394), search (1395), the article page (1396) and the live demo (1397). Drawn at iPad landscape (1366 × 1024), dark, English; other sizes follow
`responsive.md`, the other themes follow the tokens. Strings: [`copy/academy.md`](../../copy/academy.md).

## Where it lives

- **Its own address, outside the editor**, in the Homepage's world: the index at `/academy`, each article at
  `/academy/<slug>` (`/academy/draw-a-peyote-bracelet`), under the address's language folder as the Homepage is. An
  article's address is what a person shares or bookmarks.
- **The way in:** a row **Academy** in the Menu's Help section, first, above Keyboard shortcuts, in the editor's Menu
  and in the Homepage's. It opens the Academy in the same tab, as the Homepage row does. Its icon is still to come
  (the set has none that fits; `info` stood in on the mockups and must not ship).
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
  `--hover-fill` behind the stage, radius `radius-lg`. A press shows that stage's articles as cards under the path
  (not drawn yet; the first build ticket settles it with the owner).
- **The app**, second: a grid of article cards, four columns, 12px apart. Grouped by area: Start, Draw, Colors,
  Frames, Keep.
- **Article card:** a button, `elevated` fill, 1px `line-strong` edge, `radius-lg`, 8px in. On top a 72px picture on
  `board` (`radius-sm`): an app article shows its feature's icon at 2.5rem in `muted`; a pattern-to-piece article a
  small piece of beads. Under it the title in `type-control` (wraps, never cut), then the meta line in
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

- **Back:** **Academy** after the `chevron-left` icon, a 44px pill (1px `line-strong` edge), top left.
- **Two columns:** **On this page** on the left, 200px, sticky while the article scrolls: the `lab` label, then one
  44px row per heading, a 2px `line` rule on their left, the heading being read in `accent-strong` with an `accent`
  rule. The article on the right, at most 680px, paragraphs at most 64ch.
- **Head:** the meta line (stage chip, technique chip, `{n} min read`), the title in `type-serif-heading`, the lead
  paragraph in `muted`.
- **Body:** headings in `type-title`; text in `type-body`. Pictures sit on `board` (`radius-sm`, 12px in) with a
  caption in `type-meta`, `muted`. Drawings of what the app doesn't draw (beads from the side, thread, needle, clasp,
  hands) are HandDrawn.
- **Live demo:** a figure on `elevated`, 1px `line-strong`, `radius-lg`, 12px in. Its head holds the **Demo** chip
  and **Pause** (**Play** once paused or finished); its body is the editor's own parts, exactly as in the editor,
  never sketched; its foot **Open editor from here** (secondary). It fills one bead at a time and then stops; Play
  after the end starts it again. It plays only while it is on screen; with reduced motion it shows its end state.
- **End:** **Try it in the editor** (primary), then **Back** and **Next** side by side: two tiles on `elevated`, at
  least 64px, the word in `type-meta-small`, `muted`, the article's title in `type-control`; Next on the right,
  aligned right.

## Accessibility

- A stage button is named by its name and its count ("1 Draw, 4 articles"); its bead and the thread are
  `aria-hidden`.
- **On this page** is a `nav` with that name. The search field is labelled **Search the Academy**; its result count
  is announced.
- Every drawing is decoration: the words beside it carry the meaning.

## Still open

- The Academy icon.
- What a press on a stage does (proposed above: show its articles under the path).
- The articles themselves and their pictures; the list on the mockups is a draft.
