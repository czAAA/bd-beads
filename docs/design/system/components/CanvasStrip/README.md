# CanvasStrip: the header strip on top of the canvas box, on every App page (`src/components/canvas/CanvasStrip.vue`)

One component for the editor, the Homepage and its demo, Convert image, the Projects library and the Academy (ADR 0085). It names the open Project and nothing else: no title, no size, no zoom percent.

## Look

- **The strip** is as tall as its tallest item and a pixel each side (`--strip-height`), joined to the canvas box's top edge with its corners (`--canvas-box-radius`) and a faint `box-muted` divider under it.
- **Buttons** are plain icon buttons (IconButton card); Menu and Project are text buttons with their icon (Button card). The one whose panel is open sits on `ink`, as do Rulers and Reference image while on.
- **Dividers** (`--strip-divider-height`, faint `box-muted`) stand after Undo and Redo and before Export, only with a Project open.
- **Brand:** the logo in `accent` and the wordmark in the `brand` style.

### Slots, left to right

Each part goes in a named slot; a width changes only the strip's grid, so no two things share a place.

1. **Left:** Menu, always there, then Project, hidden and not disabled with no Project. Convert image and the Projects library have **Close** in Project's place.
2. **Middle:** the Brand, centred on the strip whatever the sides hold, then Buy me a coffee, or the Demo tag in the Homepage's demo.
3. **Right:** Undo, Redo, then the tools (Reference image, Shelf, Rotate Canvas, Rulers, zoom in, zoom out, Fit), then Language, then Export.

### Room

On every strip but the Homepage's and its demo's, every word shows while all the tools show without scrolling. Else the strip gives up one thing at a time, only as many as it needs, and takes them back as room returns:

1. the word "Menu";
2. the wordmark: the logo moves before Menu;
3. the Language code: the `globe` stays;
4. Buy me a coffee: the Menu row is then the way in;
5. the Project's name and the centred layout: one row from the left, with a divider between the sections and the free room shared equally between them;
6. the logo;
7. the buttons' width. On a coarse pointer this is the one place a target is narrower than `touch-target`, still as tall, so that every tool stays in sight on a phone.

Only then do the tools between Undo · Redo and Language scroll; Undo, Redo, Language and Export never do. The row fades (`--strip-fade`) at an edge that cuts a control, with a chevron over it that scrolls it on. Buttons are never squeezed. Words given up stay for screen readers and in Tooltips.

## Behavior

- **Menu, Project and Export** open their panels under them (MenuPanel, ProjectPanel and ExportPanel cards).
- **Project** shows the Project's name, cut at `--strip-project-name-max`; its Tooltip and accessible name keep it whole. A dot (`--note-dot-size`, `accent-strong`) on its icon says the save reminder waits in the panel.
- **The Brand** is a link to the Homepage in the editor and the Academy. On Convert image and the Projects library it is not. Convert image is left only through Close, Escape or a Menu action, each of which asks first once a picture is set.
- **Language** is the Menu panel's own picker, here so it can be found by someone who can't read the Menu. On every page but the demo.
- **Reference image** opens the file picker while the Project has no picture, and shows and hides it once it has one. Its key only shows and hides.
- **Shelf** opens Menu on the Projects library with the Shelf section unfolded and in sight.
- **Rotate Canvas** turns the whole picture a quarter clockwise; no bead, Frame or name moves. It is saved with the Project and is no Undo step. Its icon draws the bead's Type (the Frame's Bead, else the Canvas's), and the bead with its thread turns as the Canvas is turned, so it shows which way the thread runs; the arc stays. On a two-finger twist it waits until the fingers lift. It stays on with rows done, and is away while a Frame is expanded.
- **Rulers** is off until switched on, then kept on the device, and never turns on by itself.
- With no bead on the Canvas, Rotate Canvas and Rulers are off, each with its reason; Rulers then reads as not pressed.
- **Zoom** runs in even steps from 10% to 400%. An expanded Frame has limits of its own (MarginSheet card, Fit and moves).
- **Fit** puts the whole Frame with its margin sheet in the middle of the room the Tool pill leaves; with no Frame the drawing, or the origin of an empty Canvas. A Project opens at its fit.
  - With a Frame it goes past 100% until the sheet fills the room, but no further than a comfortable bead (`LARGEST_FIT_BEAD_PX`), so a tiny Frame is not blown up. With none it never goes above 100%.
  - While a Frame is expanded, it goes back to how the Frame opened (MarginSheet card, Fit and moves).
- **The save ring** is not on the strip: it sits over the drawing under Export (SaveReminder card).

### The Homepage

- **Its strip** has the rolling slogan in the wordmark's place (Homepage card), the way into the editor beside Menu, and a zoom that scales the page's own content. The way in is away on the Welcome section, which has its own, with its place kept; away, it is out of the Tab order and hidden from screen readers. On a narrow strip it takes a row of its own.
- **On a phone** it has no zoom, and a button to the Projects library once Projects are saved.
- **The demo's strip** has no Shelf, Rotate Canvas, Rulers, zoom, Language or Export; its Brand links nowhere. Expand is a word, as the icon set has none for it.
- Both hide the words of Menu and Project by the width alone.

## Sizes and input

- The strip shows at every width. **Over an expanded Frame on a phone it is hidden** (MarginSheet card, Expanded on a phone). Approved 2027-01-02 (ticket 1561), not yet in the app: ticket 1562 hides it over one on an iPad too (Expanded on an iPad).
- Under 1024px a Project opened from the library says its name once in a toast, as the strip may not show it (Message card).

## Accessibility

- Menu, Project and Export are `aria-expanded`, never `aria-pressed`. Project and Export open dialogs (`aria-haspopup`); Menu's panel is a plain region.
- Rulers and Reference image are `aria-pressed`; Reference image only once there is a picture.
- Each slot is one Tab stop: ←/→ step inside it and stop at its ends, ↓ opens a panel or list.
- Dividers and the scroll chevrons are hidden from screen readers and Tab.
