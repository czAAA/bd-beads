# BetaChip: a small **Beta** label after the name of a feature still being tested (`src/components/ui/BetaChip.vue`)

Which features are in beta is one list, `src/domain/betaFeatures.ts`: taking a feature out removes all its chips.

## Look

- The word in `meta-tiny`, `accent-2` on `accent-2-soft` with an `accent-2` edge, `radius-full`, just after the name it follows. Text-sized, no icon, never wrapped.
- **Inside a button** it sits at the button's end, wholly inside the edge. In a narrow row its padding and the button's gaps give way first.
- **Popover:** the Tooltip's look (Menu card), a line of text and **Send feedback**.

## Behavior

- **Where:** only where a feature is named as an entry point or heading: a button, a card, a title. Never in running prose, a toast, a tour, What's new or an exported file. Not on a rectangle Starter or the Fringe earring, nor on the Project file.
- **Opens** on hover with a mouse or on keyboard focus. Escape, a press outside or focus leaving closes it.
- **A click on the chip is the click of what it sits in.** Only Send feedback is the chip's own. It opens the Feedback sheet with the message started as the feature's name and "(beta)" (FeedbackSheet card).
- **The text never says "free":** no promise about price in the UI.

## Accessibility

`role="button"` with a Tab stop of its own; Enter or Space opens and closes it, and its keys never reach the host.
