# Glossary: Academy

The Academy, where a beader learns the app and weaving. Part of the glossary split out of `CONTEXT.md` (ticket 380); the index is [README.md](README.md).

**Academy**:
The pages outside the editor where a beader learns, at `/academy/` and in each language's folder (`/ru/academy/`): an index of Articles in two categories, **From pattern to piece** (drawing a pattern in the app, then weaving it into a finished piece, by Stage) and **The app** (each feature and how it works, by area: Start, Draw, Colors, Frames, Keep), and one page per Article (ticket 1392, ADR 0111; Academy card). Until it launches it shows only where it is a preview feature: on dev, a local build and the tailnet, or on a device that opened an address with `?preview=academy`; everywhere else its addresses are the not-found page.
_Avoid_: help, docs, wiki, tutorials, learning center

**Article**:
One page of the Academy: a title, a lead, a read time and a body of text, pictures, hand-drawn drawings and live demos, filed under From pattern to piece (a Stage and a Technique, or All) or The app (an area). It is written once per language; a language without its own shows the English one, saying it isn't translated yet. Its address is its slug, in English in every language (`/academy/draw-a-peyote-bracelet/`).
_Avoid_: post, guide, lesson, tutorial, page (alone)

**Stage**:
One of the four steps From pattern to piece walks, in order: 1 Draw, 2 Export, 3 Weave, 4 Finish. Every Article of that category belongs to one.
_Avoid_: step (the converter's), phase, level, chapter
