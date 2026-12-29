# MenuPanel: the Menu, and the shell, sections, rows and pickers every panel is built from (`src/components/shell/AppPanel.vue`, `PanelHost.vue`, `MenuPanel.vue`)

The Menu holds what is about the app and the device. The open Project is the ProjectPanel card, the export the ExportPanel card, a Frame's popover the MarginSheet card. Menu, Project and Export share this shell, one open at a time. Nothing in the Menu repeats a tool: Rulers, Undo, Redo and zoom are the Canvas strip's, Mirror is the Tool pill's.

## Look

- **Shell:** a dropdown under its strip button on every screen size (ADR 0046), `--panel-width` wide, never wider than its box less `--frame-panel-gap` a side. Export takes `--panel-width-small`; Keyboard shortcuts `--panel-width-wide`, the one Subpanel that widens it. `radius-lg`, `--overlay-fill`, a 1px `--overlay-line` edge (2px `line-strong` and no shadow in high contrast), `elevation-3`, `z-popover`, padding `space-8`.
- **Height:** it ends above the canvas box's bottom bar and the Replace color strip, never over them. Past that its body scrolls under a pinned header. The edge where more lies fades over `--panel-edge-fade`, and a thumb (`--panel-thumb-width`, never shorter than `--panel-thumb-min`, `line-strong`) stands in the right padding, since a tablet shows no scrollbar. The thumb is a look, not a handle. Where everything fits there is neither.
- **Density:** rows are `--panel-row`, sections split by a 1px `line-soft` rule.
- **Folded parts stand out:** a closed section's label and chevron, a closed fold row, Beads needed's "Show all colors" and a folded QualitySlider are `accent-2`, never the one accent; open, they are `muted` or `ink` again.

## The shared parts

- **PanelSection:** a folding section. Its header is one button: the label in the `label` style, an optional summary in `meta`, a chevron (down when open, right when closed). Open or closed is kept on the device, by panel and section; a first visit finds every section open but those that start folded. Help read once is an Info button after the label. A section that must never fold has the same heading with no button and no chevron.
- **PanelItem:** a row: icon, label (`control`), an optional value in `meta`, and a mark in `muted`: › opens a Subpanel, `external` leaves the app, a fold mark unfolds rows right under it and closes nothing. `accent-strong` text for the panel's main action, `danger` for a destructive one. Disabled, it is `faint` and its Tooltip gives the reason. Busy, it shows loading beads in the mark's place.
- **PanelPicker:** a setting shown as its value: icon and label at the left, at the right a small button (`--picker-height`, `button`, `button-line`, `ink` edge while open) with the value. Every setting with three or more choices is one, and Input and Writing hand; any other two-choice toggle stays a SegmentedControl on its row. It opens a Menu (`--picker-menu-width`) with a check on the chosen one. The first and last option's outer corners run parallel to the list's.
- **PanelListRow:** a still two-line row with a thumbnail on `board`: a Frame in the Project panel (`--library-thumbnail-size`, its name on up to two lines) and the reference image's picture (`--panel-thumbnail-size`).
- **PanelSwitchRow:** a name, an optional Info button and a switch at the end.

## Sections

One list, in one order, on every page: the editor, Convert image, the Homepage and the Academy. A row that leads to a page is left out on that page, with no current-page mark anywhere. A page added later goes under Help. The Homepage's demo is the exception: Projects and Keyboard shortcuts only, so nothing in it changes the app.

1. **Account**
   - A Guest has **Sign in** (SignIn card), in `ink`, since New Project is the panel's one accent row, with a note that everything works without an account.
   - Signed in: the email as a fact, not a button (selectable, cut at its end, whole in the Tooltip), and the plan, always whole; on a phone the plan drops under the email. No name and no picture: neither is stored. The settings line never changes; the list behind its Info button grows as more settings are kept in step.
   - **Sign out** asks nothing, since nothing on the device is lost. **Delete account** asks first (ConfirmDialogs card).
   - Offline, the remembered email shows exactly as signed in. A session that ended goes back to the Guest's state with no toast.
   - Back from Google, "Signing you in…" shows as a toast after `loading-delay`, then the Menu opens on this section with no other toast. With no answer the section says the account could not be loaded, never Sign in, and asks again when the tab comes back into view or the Menu opens.
   - Sign in is never disabled: with no backend a press shows a toast and opens nothing (Message card).
2. **Projects:** **New Project** (accent, ›) pushes its form; **Projects library** with its count (none when the count is unknown) opens the library page (ProjectsLibrary card), and a Subpanel only on the Homepage and in demos. Convert image has no row: it is on New Project's form.
3. **Preferences:** Language (each language by its own name), Theme, Tools position, then Input and Writing hand, both absent, not disabled, until a pen has been seen. Report a translation problem is not here: it is the foot link of the Canvas strip's language picker.
4. **Help:** Install app, Academy (only where the Academy is on, ADR 0111), Keyboard shortcuts (ShortcutsHelp card), Send feedback (FeedbackSheet card), Homepage, Editor.
5. **About:** Source code (the AGPL's network clause needs it, ADR 0031), Privacy policy, Count app opens, Buy me a coffee (its icon a deliberate second accent mark; no row while the app has no link for it), and the Version with its build mark, a row that is not a button.
   - **Count app opens** is on by default and this device's alone, never one of the settings kept in step. Under Global Privacy Control it shows off and disabled, and its Info button says why.

On the Homepage and in the Academy a row only the editor can do opens the editor on it.

**Approved, not yet in the app (tickets 0323, 0389):** the email row gains a › and pushes an Account Subpanel with passkeys, Sign out on all devices and Delete account.

### Install app

The row is there only where this browser has a way to install, never once the app runs installed, and never in a demo. The app never suggests installing on its own. Chromium's row opens the browser's own dialog. On an iPhone, an iPad and Safari on a Mac it pushes numbered steps under Apple's own names, a note that the installed app starts with an empty library of its own, and an `accent-2` **Export library** button, disabled with its reason while there is nothing to export.

## Behavior

- **Closes** on Escape, on its own button and on a press outside, which only closes. A press on the bottom bar or on a notice's button is not outside: it acts at once and the panel stays. While Export shows a Selection, neither is a press on the canvas or the Selection bar.
- **Motion:** in over `duration-base` with a small move, a fade only under reduced motion.
- **Leaving:** a row that leaves the page first awaits the page's leave guard, which may ask. The Menu knows nothing of which page asks (ADR 0085).
- **Opens on New Project** while the library is empty, but never over Convert image.
- **Subpanels** are a stack over the root. The header holds Back and the title, with a short fact or a key at the right; the whole header row goes back. Back and Escape pop one level and focus the row that opened it; Escape closes the panel where the Subpanel was the opening view. A footer stays pinned under a `panel-rule`. Closing the panel or swapping to another resets it to the root and drops a draft.

## Sizes and input

Rows are `--panel-row` with a mouse and `--panel-row-touch` on a coarse pointer, a deliberate exception to `touch-target` (`responsive.md`). Two-line rows are `--panel-row-two-line` and `--panel-row-two-line-touch`, a picker's button `--picker-height` and `--picker-height-touch`. A picker's options touch each other, so each is its own hit area.

## Accessibility

- The strip button has `aria-expanded`; Enter, Space or Down opens on the first item. Arrows, Home and End move, Tab and Shift+Tab wrap (ADR 0075); a field keeps its own keys.
- The Menu is a `region` with buttons, not a `menu`, because it holds headings and pickers, which a `menu` may not. Project, Export and every Subpanel are `dialog`s.
- A Subpanel's focus enters on its first field, or on the panel itself where a field would raise a touch keyboard. Closing gives focus back to the opener, but not after a press outside.
- A section's header has `aria-expanded` and names its group. A picker is named "{label}: {value}", its options `menuitemradio`. In a panel → also opens it and ← closes it; Escape closes the picker only.
