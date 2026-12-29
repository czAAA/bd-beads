# openbeads design system

openbeads is a bead pattern editor. The canvas is the largest thing on screen; everything else is compact chrome around it. Three themes share one layout and one set of components: only the tokens change.

This file has the rules that hold everywhere and the index of the cards. [`DESIGN.md`](../../../DESIGN.md) says which source wins, where each topic lives and how to change any of it.

Read a component's card before you use or change it. A value you did not read from a token or a card is a guess.

## Principles

- **An editor, not a page.** Give the canvas the space and keep the chrome compact. The editor never scrolls as a page. The pages around it (the Homepage, the Academy, the privacy policy) use the same tokens and voice, drawn lighter and more by hand, and do scroll.
- **One accent per theme.** `accent` marks the single most likely next action in a region, the active tool, the current row, the brand mark and the open Project. Two primary buttons never sit next to each other. `accent-2` never competes with it: it marks what is quieter than the next action (the export buttons, a folded section, the converter's steps and handles, the Beta label, the Activity map).
- **Flat, with hairlines.** Light separates surfaces with hairlines and a few soft shadows. Dark steps through four surfaces, `canvas` → `surface` → `panel` → `elevated`. High contrast uses borders.
- **Strict type roles.** Inter for what you read or press, DM Mono for labels and meta, Instrument Serif for the brand and display lines.
- **Nothing borrowed.** No company or product names, logos or imagery. The one exception is Google's "G" on its sign-in button ([SignIn](components/SignIn/README.md)).

## Content

Voice, sentence patterns, the glossary, numbers and units are in [`writing.md`](writing.md). Three rules are easy to break from the design side:

- Labels and meta are lowercased **by style** (`label`, `meta`, `meta-small`), never in the string, so the same string works outside a label.
- Meta values are joined with a spaced middle dot: "Width 40 · Height 30".
- No emoji.

## Color

- **Surfaces:** the page is `canvas`; the canvas box is `box`, flush with the screen, with no border, corners or shadow. Panels and popovers are `--overlay-fill` with a `--overlay-line` edge. Dividers inside them are `panel-rule` or `line-soft`.
- **The drawing area** is one background the maker picks ([CanvasBackground](components/CanvasBackground/README.md)). Exports use `print-board`.
- **Text:** `ink` for primary text and icons, `body` for secondary text, `muted` for labels and meta, `subtle` for what is off but still read, `faint` only for disabled, `accent-strong` for accent-colored text and thin marks. `accent` is a fill.
- **Status:** `danger` for errors and for what deletes. `warning` only as a message's edge or icon, never as text.
- **Row progress fill** is `--track-fill`, a gradient in light, so it isn't a token.

Contrast and never color alone: [`accessibility.md`](accessibility.md).

## Type

- `control` is for buttons, row labels and section titles; `body` for running text; `tab` for small buttons and segments; `small` for second lines and tooltips; `pill` for a PanelPicker's value; `title` for the titles of panels, modals and cards.
- `label` and `meta` are for group labels and the values beside them; `meta-small` and `meta-tiny` for hints, counts and key hints; `ruler` for the canvas rulers.
- `brand` is only for the word "openbeads". `serif-heading` is for a heading on the pages outside the editor, `tagline` for the rolling slogan, `note` for a plan's handwritten line. On exports the same face sets the technique word and the maker's name.
- No word sits alone on a short text's last line: a text of one or two lines (a heading, a hint, a lead) is `text-wrap: balance`, a short paragraph of more is `text-wrap: pretty`. Running text in panels and long notes keep the browser's own wrap.

## Spacing, corners, elevation

- Spacing is `space-*`, on a base of 4px with finer steps for tight control groups.
- **Corners** are steps of the `radius-*` scale; each step's `usage` in `tokens.json` says what it is for. What the Canvas and exports draw is drawing geometry, not this scale.
- **Nested corners run parallel.** Where a shape sits in another's corner (the first item of a menu, the button at the end of a bar), its corner there is the outer radius less the gap between the two edges (padding plus border), written as a `calc()` from the outer step and never under `radius-xs`. Where the gaps across and down differ, so do the two radii of that corner. A shape whose gap is at least the outer radius, or that sits away from the corners, keeps the step for its kind.
- **Elevation:** `elevation-1` for a card, `elevation-2` for small things that float over a surface (the Save reminder), `elevation-3` for popovers, panels, modals and messages. These are `none` in dark, where overlays have a stronger edge instead. `elevation-float` is for what floats over the Canvas among the pieces (the Tool pill, the Radial toolbox) and is cast in dark too. High contrast has no shadows.

## States

Hover, pressed, focus, disabled, selected and motion: [`interaction-and-motion.md`](interaction-and-motion.md). Empty, loading, errors and results: [`forms-and-states.md`](forms-and-states.md).

## Logo

- **The mark is X1 Cross-weave:** two linked beads (the bowls of b and d) whose stems cross through a shared third bead from opposite sides, as two needles do in ladder weave. It follows the icon rules: one stroke, round caps and joins, no fill.
- **Wordmark:** "openbeads" in the `brand` style, right of the mark, `space-8` apart. It has no outlined file: set it in type.
- **Color:** `accent` on `canvas`; white on the light accent tile and `on-accent` on the dark one (the app icons); or one color, `ink` or `canvas`. No gradients, shadows or outlines.
- **Stroke** gets heavier as the mark gets smaller, so it keeps its weight to the eye: 3.2 on the 48-unit grid, 3.6 at 32px, 3.8 at 22px, 4.2 at 16px. 16px is the smallest.
- **Clear space** is a quarter of the mark's height on every side.
- **Don't** fill the beads, vary the stroke within the mark, rotate, stretch or flip it, move the shared bead, cut the tails, or turn it into a face.
- **Files:** [`assets/Logos/`](assets/Logos/README.md).

### Favicon

The favicon is the mark at its small stroke. It follows the **browser's** light or dark setting, not the app's theme, because the tab bar belongs to the browser. [`favicon/`](favicon) holds the set, copied to `public/`: `favicon.svg` with its own `prefers-color-scheme` rule, and `favicon.ico`, `favicon-32.png` and `apple-touch-icon.png` as fallbacks.

## Icons

How they are drawn, their sizes and colors: [`assets/Icons/`](assets/Icons/README.md). The canvas pointer of each tool: [`assets/Cursors/`](assets/Cursors/README.md).

## Index

One line per card, checked by `src/styles/designCards.test.ts`.

### Canvas and Frame

- [BeadBoard](components/BeadBoard/README.md): how beads, empty positions, pieces and the current row are drawn
- [BeadHover](components/BeadHover/README.md): how the Pattern answers the pointer, and the cursors
- [CanvasBackground](components/CanvasBackground/README.md): the drawing area's one background, and how it is picked
- [CanvasStrip](components/CanvasStrip/README.md): the strip at the top of the canvas box, on every App page
- [Frame](components/Frame/README.md): a sheet of its own beads over the open canvas, which holds the Pattern
- [Handle](components/Handle/README.md): the one resize handle
- [MarginSheet](components/MarginSheet/README.md): the Frame's margin as drafting paper, its tools and Row progress, Expand the Frame
- [ProgressBar](components/ProgressBar/README.md): the bar of steps on the Homepage and an Academy article, and the Row progress track
- [Rulers](components/Rulers/README.md): the row and column numbers around the Pattern

### Tools and color

- [BeadColors](components/BeadColors/README.md): a Bead's Color catalog, to add a color to the Palette
- [BeadsNeeded](components/BeadsNeeded/README.md): how many beads of each color a Frame needs
- [BeadsTable](components/BeadsTable/README.md): the one table of colors with their beads
- [ColorPickers](components/ColorPickers/README.md): the Custom color button and its picker
- [ContextBar](components/ContextBar/README.md): the bar anchored to a Selection or to the Mirror's Area
- [PaletteSwatches](components/PaletteSwatches/README.md): the Palette, its swatches, and adding and editing colors
- [RadialToolbox](components/RadialToolbox/README.md): the ring of drawing actions round the pointer
- [ReplaceColor](components/ReplaceColor/README.md): giving beads of one color another color
- [ToolPill](components/ToolPill/README.md): the tools as a floating pill, and its color popover
- [ToolSheet](components/ToolSheet/README.md): the sheet a Canvas strip button opens
- [ToolTabs](components/ToolTabs/README.md): the tools, their icons and keys

### Convert image

- [ConvertImage](components/ConvertImage/README.md): the page where a picture becomes beads, in six steps
- [FoundColorRow](components/FoundColorRow/README.md): one found color, what it became and how to change it
- [QualitySlider](components/QualitySlider/README.md): the three-stop slider for Export quality
- [ReferenceImage](components/ReferenceImage/README.md): the picture under or beside the beads
- [StepFooter](components/StepFooter/README.md): the numbered steps, Back, Next and Convert
- [ValueSlider](components/ValueSlider/README.md): a slider that picks one whole number

### Projects and shell

- [ConfirmDialogs](components/ConfirmDialogs/README.md): the questions asked before something is lost
- [FeedbackSheet](components/FeedbackSheet/README.md): the modal that sends a Report
- [MenuPanel](components/MenuPanel/README.md): the Menu, and the rows, sections and pickers every panel is built from
- [Message](components/Message/README.md): a notice or a toast
- [ProjectPanel](components/ProjectPanel/README.md): everything about the open Project
- [ProjectsLibrary](components/ProjectsLibrary/README.md): the Projects library as a page
- [SaveBox](components/SaveBox/README.md): the save state and the exports
- [SaveReminder](components/SaveReminder/README.md): the round button that offers a Project file
- [Shelf](components/Shelf/README.md): Projects and Motifs as paper tags
- [ShortcutsHelp](components/ShortcutsHelp/README.md): every key and gesture, as a Subpanel of the Menu
- [SignIn](components/SignIn/README.md): the Sign in Subpanel and the Google button
- [StarterGallery](components/StarterGallery/README.md): ready-made patterns to start from

### Print and export

- [ExportPanel](components/ExportPanel/README.md): the panel under the Canvas strip's Export button
- [PngExport](components/PngExport/README.md): the Cover page as a picture
- [PrintBlackAndWhite](components/PrintBlackAndWhite/README.md): the PDF for a black-and-white printer
- [PrintChartPage](components/PrintChartPage/README.md): a chart page of the PDF
- [PrintCover](components/PrintCover/README.md): the Cover page
- [PrintPage1](components/PrintPage1/README.md): the title block, the whole piece and Beads needed
- [PrintStrips](components/PrintStrips/README.md): long thin pieces, several boards on a sheet
- [PrintWide](components/PrintWide/README.md): pieces wider than tall
- [PrintWordChart](components/PrintWordChart/README.md): the written rows after the chart

### Homepage and Academy

- [Academy](components/Academy/README.md): the index of articles, and an article's page and its blocks
- [HandDrawn](components/HandDrawn/README.md): the Academy's ink-sketch drawing style
- [Homepage](components/Homepage/README.md): the front door for a new visitor

### Controls, states and rules

- [BeadPicker](components/BeadPicker/README.md): the one way to choose a Bead
- [BetaChip](components/BetaChip/README.md): the Beta label after a feature still being tested
- [Button](components/Button/README.md): every clickable action and its variants
- [CanvasHint](components/CanvasHint/README.md): the line that says how to move the open canvas
- [Checkbox](components/Checkbox/README.md): a tick that is read later
- [ContrastAudit](components/ContrastAudit/README.md): every color pair against WCAG 2.2 AA
- [EmptyCanvas](components/EmptyCanvas/README.md): the canvas box while no Project is open
- [EmptyPanels](components/EmptyPanels/README.md): panels with nothing in them
- [FilterChip](components/FilterChip/README.md): a pill that narrows a list while pressed
- [FirstRunHints](components/FirstRunHints/README.md): what an empty Project says
- [Glossary](components/Glossary/README.md): the app's nouns and color names in two languages
- [HighContrastTheme](components/HighContrastTheme/README.md): the third theme
- [ImportResult](components/ImportResult/README.md): what Import file answers
- [InteractionStates](components/InteractionStates/README.md): every state of every interactive component
- [KeyboardFocus](components/KeyboardFocus/README.md): Tab order and the keyboard rules
- [KindLabel](components/KindLabel/README.md): a Release note's kind
- [LayerSettings](components/LayerSettings/README.md): the one section that sets a layer
- [Loading](components/Loading/README.md): the waiting indicators
- [LongerText](components/LongerText/README.md): how controls make room for longer strings
- [Menu](components/Menu/README.md): a popup list under its button, and the Tooltip
- [Modal](components/Modal/README.md): a centered dialog
- [Motion](components/Motion/README.md): durations, easings and what may move
- [NameOnExports](components/NameOnExports/README.md): where the maker's name is set
- [NewPatternForm](components/NewPatternForm/README.md): the form that makes a new Project
- [Note](components/Note/README.md): helper text under a control
- [NumbersAndUnits](components/NumbersAndUnits/README.md): how counts, sizes, weights and dates are written
- [PhoneForms](components/PhoneForms/README.md): New Project and the Starter gallery on a phone
- [SaveStates](components/SaveStates/README.md): save failed, not saved and saved
- [ScreenReaders](components/ScreenReaders/README.md): landmarks, names and announcements
- [ScreenSizes](components/ScreenSizes/README.md): the screen tiers side by side
- [SegmentedControl](components/SegmentedControl/README.md): two or three always-visible choices
- [StackingOrder](components/StackingOrder/README.md): which layer sits above which
- [Stepper](components/Stepper/README.md): the − value + control
- [SwitchAndFileButton](components/SwitchAndFileButton/README.md): on or off, and picking a file
- [TextField](components/TextField/README.md): a text input with its label, hint and error
- [ThemeToggle](components/ThemeToggle/README.md): the theme choices and the language button
- [WritingPatterns](components/WritingPatterns/README.md): one sentence pattern per kind of message
