# Context: bd-beads

**bd-beads** is a personal tool for designing and tracking beadwork Projects (hand weaving and loom weaving).

**Public name:** people see **openbeads** (ticket 401), set in the slogan's serif. `bd-beads` stays the code, repo, storage-key and file-kind name until the repo is renamed; only visible text changed.

## Quick start

- **Issue tracker**: `.scratch/` (markdown, in the private docs repo `bd-beads-docs`, linked in; ADR 0047)
- **Architecture decisions**: `docs/adr/` (also in the docs repo, linked in)
- **Agent skills config**: `docs/agents/`
- **Coding standards**: [CODING_STANDARDS.md](CODING_STANDARDS.md); testing in [docs/testing.md](docs/testing.md)

## What is this app?

bd-beads lets a single user design beadwork Projects for hand weaving (peyote, brick stitch) and loom weaving: set a Frame's size in beads (or mm/cm, converted once to beads), paint on the canvas using a Palette, and later track weaving progress row by row against a catalog of real Beads. It's a personal tool, not a multi-user product, today — see ADR 0001; ADR 0014 lays out the planned hosted phase and why it's deliberately not part of this release.

## Key concepts

- **Project**: everything saved under one name — its layers (one Canvas and up to four Frames, each a sub-canvas with its own Technique, Bead and settings, ADR 0079), Pieces (see [Language](#language) below)
- **Piece** and **Schema**: a Piece is a small independent set of touching beads on the Canvas, and has no name. A Schema, the beads inside one of the Project's Frames, is what Export (one Frame at a time), Beads needed, Row progress and Rotate act on — see ADR 0050
- **Palette** and **Bead catalog**: kept as separate concepts — a cell's color is not required to match a real Bead, and each layer has exactly one Bead, with no color-to-Bead mapping; the Palette is shared by the layers and follows none of their Beads, in sections per Color catalog — see ADR 0002, ADR 0007 and ADR 0103
- **Technique** and **Weave**: the weaving method (loom, peyote, brick stitch) determines a layer's grid geometry; a Weave is a Technique with its settings (peyote's and brick stitch's Drop), and the Canvas and the Frame each have their own, set on its own — see ADR 0038, ADR 0066 and ADR 0079. A Custom frame is a Frame with a Frame shape (ADR 0077)
- **Row progress**: an in-editor overlay, one per Frame, for tracking which rows are already woven, in the one way each Technique is woven, with finished rows locked against drawing
- **Schema size**: the Frame's columns × rows in beads; the mm shown is only an estimate, and Replace Bead keeps every bead — see ADR 0026 and ADR 0007. There is no limit on size beyond what the device can hold (ADR 0019, which removed the cell cap)
- **Bead quantities**: the per-color bead counts a Schema needs, counted straight from its painted colors (with an Estimated weight beside them) — see ADR 0007
- **Project file**: the exported `.openbeads` file (JSON with the compact bead encoding, gzipped) holding one Project (`{project}-{maker}.openbeads`, e.g. `summer-ada.openbeads`) or a whole library (`openbeads_lib.openbeads`) — the only way work moves between devices, per ADR 0001 and ADR 0048. A file of version 5 or later opens; the plain `.json` files from before ADR 0048 and the `.openbeads` files of versions 3 and 4 (before the Frame held its beads and the Project its Palette) are refused like any version this build doesn't know, since only test devices wrote them (ticket 0391)
- **Convert image**: a second way to create a Project — from a picture rather than an empty grid, on its own **App page** with five steps in one scrolling pane (Picture & bead, Background, Size, Colors, Review), the whole picture or a part of it becoming the Schema at a Width and a Height in beads (Keep the picture's shape keeps the picture undistorted, exactly on a mark where one bead is a whole n × n pixels; off, set apart to stretch it on purpose), each bead taking the color most of its area has (tickets 0888, 1378), its background found and removed, a part of the beads kept with Select, its colors reduced to one count, made empty with Make empty and snapped to Bead colors, the default Palette or kept exact (ADR 0010, ADR 0026, spec 0645, tickets 0747, 0780)
- **App page**: what fills the canvas box between the Canvas strip and the page's footer, in place of the Canvas — the editor, the Homepage or Convert image (ADR 0085, ADR 0086, ticket 0756). A page may register a leave guard that a leaving Menu action awaits (avoid: screen, view, layout)
- **Visual language**: how the app looks — light, dark and high contrast themes, tokens, layout, components, copy and artwork — is set by the design system in `docs/design/system/` (owned by the repo, baseline v19), entered through [DESIGN.md](DESIGN.md); see ADR 0021 and ADR 0030. The App shell layout below is the redesigned one (ticket 141); the redesign tickets restyle its parts
- **App shell layout**: how the screen is arranged — the **Tool pill layout** at every width: the canvas box is the screen (flush with every edge, the safe-area inset where larger), the Tool pill floating over its drawing area, the slim Canvas strip on top, and Menu, Project and Export as dropdowns from it (ADR 0046). The full arrangement is in [docs/layout.md](docs/layout.md)
- **Text fit check**: the tests that no text or Tooltip is cut off or pokes out of its box in any language at any supported width. They run with the unit tests, most of them as browser component tests (`*.browser.test.ts`), not in `npm run visual`; how it works and how to extend it is in [docs/testing/text-fit.md](docs/testing/text-fit.md)

## Language

The full glossary, with the words to avoid for each term, lives in [docs/glossary/](docs/glossary/README.md), one file per area. Grep it for the term you need rather than reading it all; use its terms in tickets, tests and code. The words the app shows a person, in every language, are settled in one place, the Glossary in the design system's [writing.md](docs/design/system/writing.md#glossary) (ticket 0989).

| Area | Terms |
|---|---|
| [Canvas and Frame](docs/glossary/canvas-and-frame.md) | Project, Schema, App page, Canvas, Layer, Table, Table turn, Grid, Position marks, Piece, Piece area, Layer settings, Frame, Last edited Frame, Custom frame, Frame shape, Seam, Off-shape, Folded beads, Keep-out margin, Edit Frame, Frame settings popover, Frames section, Move handle, Hand tool, Pen mode, Rulers toggle, Canvas zoom, Page zoom, Zoom floor, Ruler step, Ruler dot, Ruler layout, Background, Reference image, Export panel, Export settings |
| [Library, Palette and Beads](docs/glossary/library-palette-beads.md) | Project library, Safe start, Save reminder, Linked file, Installed app, Maker's name, Shelf, Motif, Palette, Edit palette, Bead, Bead color, Color catalog, Finish, Brand, Form factor, Bead size, Technique, Thread direction, Weave, Swatch letter, Project file, Import clash, My beads, In editor, Recently deleted, Library size, Huge-Project warning, Activity map |
| [Row progress](docs/glossary/row-progress.md) | Row progress, Pass, Progress bar, Row progress strip |
| [Tool pill and controls](docs/glossary/toolbox.md) | Tool group, Tool pill layout, Tool pill, Panel, Menu, Subpanel, Canvas strip, Wordmark, Canvas footer, First-run welcome, Tool button, Tooltip, Note, Tab stop, Feedback sheet, Beta chip, Report kind, Report |
| [Editing a Schema](docs/glossary/editing.md) | Eraser, Clear, Schema size, Rotate, Beads needed, Estimated size, Estimated weight, Remove row/column, Replace Bead, Custom color, Selection, Piece tool, Select all, Copy, Paste, Mirror, Mirror bar, Mirror mode, Axis, Area, Fitting size, Mirror (Selection bar), Export (Selection bar), Undo, Redo |
| [Import and rendering](docs/glossary/import-and-rendering.md) | Convert image, Crop, Project renderer, Drawing surface, Bead pointer, Letters, Word chart, File size estimate |
| [Accounts and sharing](docs/glossary/accounts-and-sharing.md) | View link, Guest, Free account, Pro, Sign-in method, Settings kept in step, Edit link, Locked Project, Sync pending, Surface view |
| [Homepage](docs/glossary/homepage.md) | Homepage, Homepage zoom |
| [Academy](docs/glossary/academy.md) | Academy, Article, Drawing, Live demo, Stage, Thread loop |

## How to run it

`npm install`, then `npm run dev` (Vite) and open the URL it prints; `npm run build` makes `dist/`. The checks, and when to run which, are in the README's [Checks](README.md#checks) and in [docs/testing.md](docs/testing.md) (Running them). How tests are written: [docs/testing.md](docs/testing.md); what a change must follow: [CODING_STANDARDS.md](CODING_STANDARDS.md).

## Where to start

`src/`, by layer (ADR 0020, feature folders inside the layers):

| Folder | What is there | Start with |
|---|---|---|
| `domain/` | Pure logic and data: Project, Frame, Pieces, Techniques, Row progress, Selection, history, encodings and file formats | `project.ts`, `changeFrame.ts`, `projectFile.ts` |
| `rendering/` | Drawing on a canvas, shared by the editor, previews and exports: the Project, overlays, rulers, print pages | `projectRenderer.ts`, `overlayRenderer.ts` |
| `services/` | The only code that reaches outside the page: the Project library in IndexedDB (localStorage where the browser refuses it), preferences, image decoding, file download | `index.ts`, `libraryStore.ts`, `indexedLibraryStore.ts` |
| `composables/<feature>/` | The app's behavior, one composable per concern; user flows are `use<Name>Flow` | `shell/useAppShell.ts` (wires them all), `project/useEdit.ts`, `shell/controlRegistry.ts` |
| `components/<feature>/` | The Vue components for each feature: `canvas`, `tools`, `palette`, `export`, `import`, `project`, `shell` | `shell/AppShell.vue` |
| `components/ui/`, `composables/ui/` | Primitives every feature builds on: `IconButton`, `AppButton`, `MenuButton`, `AppSwatch`, `AppNote`, `AppTooltip`, modals, menus, form fields; generic composables | `controlAction.ts` |
| `i18n/` | One typed dictionary per language (English, Russian, Ukrainian, Belarusian, Chinese, Spanish, Polish), each a folder of area files put together by its index (ticket 1135), plurals, the language switch | `translations.ts` and `translations/<area>.ts`; `en.ts` and `en/<area>.ts`, and the same for `ru`, `uk`, `be`, `zh`, `es`, `pl` |
| `theme/` | Light, dark and high contrast, following the device | `theme.ts` |
| `styles/` | Tokens and shared CSS, from the design system | `tokens.css`, `design-values.css` |
| `homepage/` | The Homepage, at the main address (its own entry, the root `index.html`; the editor's is `app/index.html`, ticket 1052); how it is built: [docs/homepage.md](docs/homepage.md) | `HomePage.vue`, `homepageRoute.ts` |
| `academy/` | The Academy (its own entry, `academy/index.html`, copied per Article and language folder by `vite.academy.ts`, ADR 0111) and its Articles, one markdown file per language in `articles/<slug>/`, read by `domain/academyArticle.ts` | `AcademyPage.vue`, `articles.ts` |
| `pwa/` | The offline shell's service worker, which `vite.pwa.ts` writes into the build as `sw.js` with the list of built files (ADR 0045); its page-side half is `services/offlineShell.ts` | `serviceWorker.js` |
| `testUtils/` | Shared test helpers ([docs/testing/helpers.md](docs/testing/helpers.md)) | `seedProject.ts`, `editHarness.ts` |

Entry files: `src/main.ts` (the editor's: mounts `App.vue`), `src/homepage/homepage.ts` (the Homepage's: sends a maker with Projects on to the editor), `src/App.vue` (pure composition, ADR 0020). Browser checks live in `e2e/`. Where things sit on screen: [docs/layout.md](docs/layout.md).
