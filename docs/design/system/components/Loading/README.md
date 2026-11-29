# Loading

The waiting indicators: three beads, or a progress line when the share done is known.

- Three beads that swell in turn, in `accent`, for waits without a known length (opening a large Pattern); a 4px track with `--track-fill` when the share done is known (converting a picture, building a PDF).
- Shown only after 300ms, so fast work never flashes. With reduced motion the beads stand still. The text says what is happening (new copy, proposed).
- **The busy button** (ticket 1230): a button that was pressed and is working shows the three beads, small (8px, 4 apart), first in the button, before its mark or icon and its words, which now say what is happening ("Opening Google…"). It is `aria-disabled` and `aria-busy`, so a second press does nothing, and a status line (visually hidden) says the words once as it turns busy, since its own words change under a focus that stays on it. Its look is the Button card's disabled look; the beads are `accent` and follow the rule above: they swell in turn, and with reduced motion they stand still. Unlike a wait, the button shows them from the press, with no delay: the press itself is what the person is watching.
- **The busy row** (ticket 1230): a Menu row that asks the backend before it opens (Sign in) puts the same small beads in the place of its mark (›) once the wait has lasted 300ms, so an answer faster than that changes nothing. The row stays as it was otherwise and is `aria-busy`; a second press opens nothing twice. The beads go as the Subpanel opens or the toast comes.
- Also the page's splash before the app loads (ticket 69): the three beads, centred, inline in `index.html` on the theme background, with no text, appearing only after 300ms; orange in the light theme, yellow in the dark.

Hand-written from the Phase A sign-off (forms, screens and states); static rendition.
