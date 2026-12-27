# Glossary: Academy

The Academy, where a beader learns the app and weaving. Part of the glossary split out of `CONTEXT.md` (ticket 380); the index is [README.md](README.md).

**Academy**:
The pages outside the editor where a beader learns, at `/academy/` and in each language's folder (`/ru/academy/`): an index of Articles in two categories, **From pattern to piece** (drawing a pattern in the app, then weaving it into a finished piece, by Stage) and **The app** (each feature and how it works, by area: Start, Draw, Colors, Frames, Keep), and one page per Article (ticket 1392, ADR 0111; Academy card). Until it launches it shows only where it is a preview feature: on dev, a local build and the tailnet, or on a device that opened an address with `?preview=academy`; everywhere else its addresses are the not-found page.
_Avoid_: help, docs, wiki, tutorials, learning center

**Article**:
One page of the Academy: a title, a lead, a read time and a body of text, pictures, hand-drawn drawings and demos, filed under From pattern to piece (a Stage required, and a Technique, or All) or The app (an area, and a Stage if it fits one: Starters and Convert image are Draw, Saved Projects and files has none). It is written once per language; a language without its own shows the English one, saying it isn't translated yet. Its address is its slug, in English in every language (`/academy/draw-a-peyote-bracelet/`).
_Avoid_: post, guide, lesson, tutorial, page (alone)

**Drawing**:
A hand-drawn figure in an Article, written in its body as `::drawing[name]` on a line of its own: HandDrawn beads lying on their side, their thread and the needle, for what the app doesn't draw (HandDrawn card, Drawings: approved 2026-12-20, built by tickets 1422 and 1423). Every bead in it is the same drawing, only its color changes; its thread runs in numbered Thread loops, at most 3 and about 12 beads, or the figure splits into two Drawings. The Drawings of "Zip the ends" (ticket 1526) are the exception: plain beads standing with their hole up, a whole piece of them, and one thread with no Thread loops. A Drawing is light in every theme, on a light sheet. Decoration: the words beside it carry the meaning.
_Avoid_: illustration, sketch, picture

**Demo**:
A figure in an Article that is only to watch, always said with its name ("bracelet demo", "draw, frame, export demo"); never "the demo" alone (ticket 1417; Academy card, Demo). Written in the Article's body as `::demo[name]` on a line of its own, and the file beside the Article's language files, shared by every language, decides what it plays: `name.openbeads` (a Project file as the editor saves it) plays a Project on the editor's own drawing, its Frame on its Margin sheet filled one bead at a time in the order the Frame is woven (ticket 1397); `name.demo.ts` plays a scripted run of the **homepage demo** editor with the ghost hand, on the homepage demo's own engine, in every language and always the current UI. Unlike the homepage demo's, its Menu's **New Project** opens the form (ticket 1418), so a setup demo can fill it in and press **Create Project**. Under it is one bar as wide as its Frame (ticket 1424; the old head and foot became this one bar): Pause and Play on the left, Play after the end starting it again, and **Open editor from here** on the right; the figure has no card and no chip, and is as wide as its Frame. It plays only while it is on screen, and with reduced motion shows its end; `::demo[name]{still}` shows only its end state, with no Pause or Play, for either kind. Nothing in it can be pressed, and it touches no library, Palette, setting or Undo. **Open editor from here**, and the Article's **Try it in the editor** (a bracelet demo only), keep a copy of its Project in the beader's library and open the editor on it, by the homepage demo's path. A named demo with neither file, or with both, fails a test.
_Avoid_: animation, video, preview, live demo, the demo (alone)

**Sea glass**:
The Academy's one bead palette: teal (Delica DB1576, the base), sand (DB1131, the second color) and coral (DB235, "this one" or the accent). Every bead a new or updated Article shows is one of the three, in Drawings, demos and pictures of the app alike; the homepage demo and the Starters keep their own colors (Academy card, Bead colors: Sea glass; approved 2026-12-25, ticket 1481; the demos already in the app change with ticket 1482).
_Avoid_: the Drawing palette, the Academy colors, theme

**Stage**:
One of the four steps From pattern to piece walks, in order: Draw, Export, Weave, Finish, named and never numbered (`draw`, `export`, `weave`, `finish` in an Article's front matter and in `?stage=`). Any Article may carry one, at most: a From pattern to piece Article must, an app Article may. It is the index's only filter: pressing one on the bead path shows only its Articles in both categories (an app Article with no Stage hides), and its count of Articles is its Tooltip.
_Avoid_: step (the converter's), phase, level, chapter

**Thread loop**:
One run of the needle in a Drawing, from where it enters its first bead to where it turns or stops; numbered 1, 2, 3 in the thread's color beside the thread where it starts, with one arrowhead on the thread pointing the way it goes (HandDrawn card, Sequence numbers; built by ticket 1423). The needle ends the last one.
_Avoid_: pass (Row progress's), round, step (the converter's)
