# Message: a notice that stays in its place, or a toast that comes and goes (`src/components/ui/AppMessage.vue`, `ToastRegion.vue`)

## Look

- `panel` fill and a `panel-line` edge in light, `elevated` and `line-strong` in dark; `radius-lg`; a left edge (`--tone-edge`) and an icon in the tone's one color, in every theme.
- **Tones:** success and info `accent-strong`, warning `warning`, danger `--message-danger` (gold in dark).
- A toast is at most `--message-max-width` wide with `elevation-3`; a notice has no shadow. High contrast has a 2px `line-strong` edge and no shadow.
- The text (`body`), then actions, then ×. A word longer than the line breaks where it has to, so a Project name never runs out.
- **Actions:** a toast's are underlined text, a notice's `in-box` buttons. One action stays beside the text; two go on a line of their own under it, so the text keeps its room on a phone.

## Notices

- **Notice row,** across the top of the editor: a failed save, which stays until a save gets through and can't be closed, and a Project that didn't open last time, named, with Remove and Export Project file. Each action works on its first press, even while a panel is open.
- **The library could not be read:** shown alone on the page, never with the Homepage or the editor, with Reload as its one action. The Homepage's library shows the same in place of its list.
- Other notices stand beside what caused them: SignIn, FeedbackSheet, ConvertImage and ProjectsLibrary cards.

## Toasts

- **Place:** the canvas box's top right under the strip, on `z-toast`, stacking downward. They start under the save ring while it shows, and under a panel that covers their corner, so a result never hides the row just pressed. Only a panel too tall for that has them on top.
- **Life:** 5 s, held while hovered or focused. An error stays until closed; so does one that waits for an answer. Showing a kind again replaces its toast and starts its clock over.

Toasts whose wording or silence is a choice:

- **Saved file:** one toast for every file that reaches the device, from one shared maker, so no save words its own. A web page never learns the folder, so it names the file and says where by the way it left: a download, the share sheet, or the linked file. Where a share needs a fresh tap, it offers **Save**. The next save replaces it, but a PNG's further list pages each stack one of their own.
- **Moved to Recently deleted:** Undo brings the Project back whole, with its Row progress, count and reference image, and opens it if it was open.
- **Frame stays:** after a change of the Canvas's Technique or Bead that leaves a Frame on another. It offers to change the Frame too, unless the Frame can't take it, and to open the Frame. A Frame that matches, or a change that changed nothing, says nothing.
- **Fill refused:** nothing encloses the spot, or the area is over the Fill cap; it says to select an area.
- **Sign-in unavailable:** gives the wait the server asks for, or says the device is offline. The app doesn't ask again before that time.
- **Kept by this browser:** once, when the browser agrees to keep the library, asked at the first exported file. A refusal says nothing, since the save ring carries the advice.
- **Made from a picture:** only for a new Project; Add to Canvas says nothing.
- **Access run out:** the dev site's own sign-in, worded as access, so that "Sign in" always means the openbeads account.

## Update ready

A toast that stays until answered, once a newer Build has downloaded behind the open editor; never in the demo, and never for a Build with the page's own Version (ADR 0045).

- It says what Reload switches to: the name and the waiting Version, then the one waiting note with its kind label (KindLabel card), or a count for each kind when several wait, with none left out. When the app can't learn what waits, the name stands alone.
- **Reload** switches to the Build. **What's new** opens the Homepage there; with several notes it is instead a button that unfolds the list in the toast, with no navigation.
- The list: under a `--message-line` rule, New, Changed, Fixed, newest first, at most 10; more wait behind a link to the Homepage, while the counts still count them all. On a short screen only the list scrolls, so the actions stay in view.
- A newer Build's toast takes this one's place, its list closed.

## Behavior

Toasts arrive over `duration-base` with a small move, and only fade under reduced motion.

## Accessibility

`danger` is an `alert`, every other tone a `status`, so each is heard once and nothing else announces it. The list's button has `aria-expanded`.
