# LayerSettings

The one section that sets a layer (ADR 0079, ticket 0670): the Canvas or a Frame, each a sub-canvas with everything a canvas has. Given a layer it sets its Technique and that Technique's settings, a Custom frame's shape settings, its Bead and its Background. The same section wherever a layer is set, so a new layer property is added here once and shows up everywhere:

- **New Project form** (NewPatternForm card): both layers of the new Project start from it. Nothing is asked; each pick is kept in the form. It has no Background (ticket 0881): a new Project starts on the device's last pick, set later in the Project panel.
- **Project panel, canvas section** (ProjectPanel card): the Canvas's. It changes any time, with a Frame and once Row progress has started, as Row progress belongs to the Frame. With a Frame on the Canvas the section is headed "Canvas, outside the Frame", and a change of its Technique or Bead that leaves the Frame on another shows the Frame stays toast (ticket 0935; Message card).
- **A Frame's title block** (MarginSheet card): the Frame's Technique, its settings and its Bead; its Background is the Margin color popover's second row (ticket 1222).
- **Starter setup** (StarterGallery card, ticket 0671): the Starter's Frame, pre-filled from the Starter. Nothing is asked; each pick is kept in the setup. Its shape's sizes are the setup's own rows, so no shape settings show here. It sits folded under the setup's Beads and technique row, after the sizes (ticket 0952).

## Layout (top to bottom, in the panel's density, MenuPanel card)

1. **Technique:** a PanelPicker (no icon) offering every Technique, or on a Custom frame only those its Frame shape supports (a Fringe earring brick stitch and loom; one saved in peyote lists Peyote too until it is switched away, as do the margin sheet's Technique chip and the Frame popover's list, ticket 1511). Then one row per setting the Technique describes, a SettingStepper (Drop for peyote and for brick stitch, each Technique's its own, ticket 0691; none in a Starter's setup for a shape no Drop changes, ticket 0872), its label above a small Stepper, lined up with the picker (10px in). Where the setting's words carry help, an Info button follows its label (ticket 0844): Drop's is "How many beads each stitch carries: 1 for plain peyote, 2 for two-drop." (brick stitch's says "plain brick stitch"), from the setting's words, never from code for one Technique.
2. **Shape settings** (a Custom frame only): one `panel-row` per setting, its name (`control`) at the left and a Stepper at the right (Rounds, Part size or Rows; a Fringe earring's Width, Top rows and Fringe length, and a V's Fringe step, a Looped fringe's Loop drop in place of Fringe length), then the Fringe style as a SegmentedControl of the setup's names under its label. Shrinking keeps what is given up as Folded beads, without asking; the steppers commit once, as one Undo step, when the panel closes.
3. **Bead:** the heading "Bead" (`control`, `ink`), then the three PanelPicker buttons Brand, Type and Size on one row (BeadPicker card). A pick only asks: the Project panel and a Frame's title block open Replace bead? for that layer (ConfirmDialogs card), and the pickers keep showing the layer's Bead until it is confirmed.
4. **Background:** the heading "Background" (`control`, `ink`), then the BackgroundColorPicker (CanvasBackground card): the three colors of the theme and the Custom color tile, the chosen one's name and hex; in high contrast the one `body` line "The Canvas stays white in high contrast.". Its radio group is named "Canvas color" for the Canvas and "Frame background" for a Frame.

The groups are 8px apart. Technique, Drop, Bead and Background are the section's field labels and share one style, `control` in `ink`, none with an icon; DM Mono lower case is for the section header and "key: value" lines only (ticket 0992). The Bead and Background groups are named groups for screen readers, named by their headings.

## Undo and Row progress

- **What is woven is undone:** a Technique, its settings, a Bead and a shape's settings are each one Undo step.
- **How it looks is not:** a Background is a view, saved with the Project and never an Undo step; Undo and Redo leave it as it is.
- **On a Frame, only what moves positions waits** while a Row progress pass is done: the Technique's steppers and the shape settings are off (`faint`), each with its reason in its Tooltip and under the shape settings the `meta-small` line "Rows are marked done. Reset progress to change the size." with a `sm` Reset progress button beside it (ticket 0848), the Frame card's line. The Technique picker, the Bead and the Background never wait: another Technique asks first and resets the progress (ticket 1292). The Canvas's never waits.

## Folded summary

Where the section is a PanelSection, its folded summary is the layer's Technique and Bead: "Loom · Miyuki Delica 11/0".

## Copy

**Three colors (ticket 1000; approved 2026-11-14, in the app since that ticket):** the Background picker shows the theme's three colors and the Custom color tile (CanvasBackground card).

English: Technique, Drop, Bead, Brand, Type, Size, Background, Canvas color, Frame background, Settings. Every language: `copy/panels.md` (Layer settings copy, ticket 0670).

Hand-written for ticket 0670; static rendition.
