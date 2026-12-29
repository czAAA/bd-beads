# TextField: a text input with its label, hint and error (`FormField`, `TextField` and `FieldCounter` in `src/components/ui/form/`)

## Look

- The label in `control` above a `field-height` field, `elevated` with a `field-line` edge and `radius-md`. It is taller than a button, as people type and read in it. The hint is `muted`, under it.
- **Multiline** is the same frame, its starting height set by the form.
- **Compact** is lower, on `surface`, for a number in a tight row.

## States

- **Focus:** an `ink` edge and the focus ring.
- **Error:** a `danger` edge, even under focus, and a `danger` line with the warning icon under the field.
- **Disabled:** `surface` and `faint`.

## Placeholder and value

- **A placeholder says what goes in the field,** in a few words with no full stop ("Your name"). It never reads like a value already set: no example, no joke, no number that could be the field's own. It never replaces the label.
- **Where an empty field falls back to a name,** that name is the placeholder, since it is what will be used.
- **What the field holds is its value,** in `ink`, never a placeholder. A field for a number or a hex selects its text on focus, so typing replaces it.

## Names

- **One limit for every name,** a Project's, the maker's and a Frame's (`MAX_PROJECT_NAME`, `MAX_MAKER_NAME`). Its counter shows only near the limit, and in `danger` past it, which only a name that came in with a file can be.
- **A name edited in place** (`EditableLine`) is saved by Enter, the check or a press outside, and cancelled by Escape or ×. Left as it was, it is kept whole even past the limit. Changed and still too long, it is refused in words, never cut.

## Sizes and input

On a touch device the keyboard rises only when the person asked for the field, by a tap on it or on what opened it.

## Accessibility

The field is described by its hint and its error. The error is a `role="alert"`, and a second refused send puts it in afresh, so it is read again.
