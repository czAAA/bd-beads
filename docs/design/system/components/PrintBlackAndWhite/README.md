# PrintBlackAndWhite: every PDF page after the cover, for a printer with black toner alone (`src/rendering/printInk.ts`, `src/domain/printTones.ts`)

What the Export panel's **Black and white** switch does to page 1, the list pages, the chart pages and the Word chart. The Cover page and the PNG stay in color, and it adds no page.

It is a one-ink design, not the color pages turned gray. An office printer prints solid black and bare paper sharply and makes every gray out of dots. At a chart bead's size a letter breaks up on the grays in between, where most colors would land, and a gray hairline comes out as a row of dots. So it uses paper, light tints and solid black, and nothing between.

## One ink

- **All text and lines are pure black:** what is `muted`, `faint` or `accent` on the color pages, the mark and the mini map's current part too. Size and weight alone carry the order.
- **Line widths** are the color pages' own.

## A bead's tone

Every bead keeps its Swatch letter, on one of these tones:

- **Paper or a tint,** `print-tone-step` apart and up to `print-tone-max`, under a black letter.
- **Solid black,** under a white one.

How the piece's colors get them:

- **Order is kept:** colors go by how dark they are, and a lighter one never prints darker than a darker one, so the picture stays readable. The lightest is paper.
- **With enough tones** each color has its own, spread evenly. With more colors than tones they are grouped at the widest gaps between them; a group's colors are told apart by their letters.
- **Solid black is for accents:** the darkest group gets it only when its colors are dark and cover no more than `print-black-share` of the beads. Otherwise it takes the darkest tint, so a piece on a large dark ground is not a sheet of toner.
- **A black bead stands apart:** it has no border, and a thin gap of paper round it, so two never run together. A round one the same.

## The rest of the page

- **Overlap** beads are paper with a regular letter, not a bold one.
- **The overview** has no letters to break up, so each bead is its color's own gray. The board has no fill and a hairline outline; the lines between parts keep their white keyline.
- **Swatches** (Beads needed, the key, the Word chart) are the bead's tone and letter inside a hairline, so a paper one still shows.
- **An empty position,** with Empty grid on, has its outline and cross in black hairline. A bead on paper tone has its letter, which tells the two apart.

## Why these tones

Measured on a simulated 600 dpi printer with a 106 lines-an-inch screen, at the smallest chart bead: a black letter is clean on paper and the two lighter tints, readable with a rough edge on the darkest, and breaks up a step beyond it. A white letter is clean on solid black alone. To test another tone: draw lettered beads at 600 dpi, turn each gray into round dots on that screen at 45°, leave black and paper as they are, and read the result enlarged.
