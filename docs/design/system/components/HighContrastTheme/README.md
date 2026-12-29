# HighContrastTheme

The added third theme, `contrast`: 7:1 text, 2px borders at 3:1, no shadows, a 3px black focus ring.

- Set `data-theme="contrast"` on `<html>`. The app picks it when `prefers-contrast: more` matches and the person has not chosen a theme; it is also in the theme menu as "High contrast".
- Values: `ink` #000, `body` #1f1f1f, `muted` #3d3d3d, `accent` and `danger` #a82c00 with white labels, every line #595959 (`line-strong` #000), every surface white; bead colours unchanged.
- Under `[data-theme="contrast"]` the focus ring and the active underline thicken (`--focus-width`, `--underline-width`, `src/styles/design-values.css`), and components thicken their borders to 2px in their own styles (the canvas box, its strip and the Progress bar in `src/styles/contrast.css`). That file also handles `forced-colors: active` with system colours.

Hand-written from the Phase C sign-off.
