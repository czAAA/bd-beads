# Building a topic's pages

How the canvas, the option pages and their states are built, and what the audit checks. Read by the `bd-ux-worker`
build and fix phases, and by the lead session before it builds or fixes anything itself.

## The canvas

`canvas.html` is drawn as a dark page you scroll, in the feel of the save-reminder mockups
(`$UX/save-reminder-mockups.html`, `$UX` being `$D`'s parent folder): a serif title, the question as the lede,
lowercase mono section labels, a section per question under a long rule, and that question's options **stacked as
rows**: each option's letter, name, idea and trade-off, then its state switches, then its live mockup at the page's
width, then the next option. The state switches stick under the bar, with the option's letter, while that option's
mockup scrolls; at the next option, its own take the place. A canvas that asks several things puts each question's
options in its own `<section data-group>`, so a section holds only the alternatives to that one question. Text sits in
the flow above its mockup and never lies over it; only the stuck switches do.

Edit, in place:
- **`canvas.html`**: the whole canvas is its `<main id="canvas">`. `data-title`, `data-question`, `data-sizes`,
  `data-themes` and `data-langs` (all three from the brief's `scope:` line, in that order, the first of each being what
  opens, replacing the scaffold's), and one `<section>` per option with `data-name="A · Name"`, `data-idea`,
  `data-tradeoff`, `data-src`, `data-states`. Each option is an artboard per size at the device's real size, scaled
  down to the page's width; the bar's size switch shows one size at a time. Several questions: wrap each one's options
  in `<section data-group="1" data-title="1 · Short name" data-question="What it decides">` (`data-sizes` on a group
  sets its sizes). Keep `data-idea` and `data-tradeoff` to a line each. The pick goes last, in
  `<aside data-recommendation>` (HTML, **bold** the option): it is drawn as the accent callout at the page's end.
- The bar has a button per option (the part of `data-name` before ` · `): a press scrolls to it, ← and → step.
- **`shared.css`**: the real component CSS, once.
- **`options/<id>.html`**: one page per option, the screen as it would be, at any of the sizes. Its `<style>` holds
  only what this option draws differently.

## Live states

Every artboard can be clicked through its states, and the canvas's chips switch them too. `option.js` writes the
state, theme and language on `<html>` (`data-state`, `data-theme`, `lang`), so a state is CSS:

```html
<button class="tile" data-goto="open" data-t-ru="Зеркало" data-t-long="Mirror, four ways">Mirror</button>
<div class="popover" data-show="open long">…</div>
```

- `data-goto="open"`: a press shows that state, a second press goes back to `default`; Escape does too.
- `data-show="open long"`: the part exists only in those states. A part that should move in is styled from
  `html[data-state="open"] .popover` instead, with the motion tokens
  (`grep -n -- '--duration\|--ease' src/styles/design-values.css`).
- `data-t-ru="…"`: the Russian, and likewise `data-t-<lang>` for every other language in the scope; the element's own
  text is the English. `data-t-long` (and `data-t-long-<lang>`) is the text in the `long` state. Only the element's own
  text changes, so an icon inside it stays; put the attribute on the element that holds the words.
- Hover: style `.x:hover` and `html[data-state="hover"] .x` in one rule, so the state shows it without a pointer.

Themes and languages come from the canvas's switches, not from states.

## The audit

```bash
node $S/audit.mjs $D 2>&1 | tail -n 45
```

WebKit at 2×, every option × size × state × theme × language, the motion sampled on each state change, and every
`data-goto` control really pressed (a press that is covered or shows the wrong state is a finding). It reports,
grouped, one line per distinct finding: text cut off or spilling out of its box, parts off the screen, texts or
controls overlapping, a color or shadow that is no token, tap targets under 44px (24px on `desktop`, which is
mouse-first), more than one thing moving at once, a label or section header on the page lying over a mockup or other
text (checked at 1710×907 and 1366×1024), endless motion, a `data-goto` to an unlisted state, a language with
no strings, console errors and files that didn't load. The full list is `$D/audit.txt`.

Fix with small edits and run again until it prints `clean: nothing found`. `data-audit-ok="clip"` (or `overlap`,
`color`, `target`, `motion`) on an element lets it off one check: use it only for a deliberate case (a bead's own
color, a panel row that is 36px by the design system), and name each use in the report. `--only a@desktop` audits one
artboard; `--browser chromium` compares.
