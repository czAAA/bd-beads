# FeedbackSheet: the modal that sends a Report to the maintainer, with no account (`src/components/shell/FeedbackSheet.vue`)

A Modal at the panel width (Modal card; ADR 0081). Nothing of a Project and nothing that identifies the device is ever sent, and a screenshot only if the person attaches it.

## Three kinds, three ways in

| Kind | Opened from | Its fields |
|---|---|---|
| general | The Menu's **Send feedback**; a Beta chip, which starts the message with its feature | Message (required) |
| translation | The link at the foot of the Canvas strip's language picker | Language (starts as the app's), Text as shown (required), Should say, Note |
| bead-color | The Bead colors list's foot row (BeadColors card) | Problem, Brand and catalog, Code, Looks like, Note |

Every kind then has Email and Screenshot, both optional, and Also sent.

## Look

- One sentence says what to write for the kind, then the fields. Message and Note start at `--feedback-message-height` and `--feedback-note-height` and can be pulled taller. They take up to 2,000 characters, the email 320, every other field 200.
- **Brand and catalog** is plain text: it is what the Bead is, not typed. **Code** starts from the highlighted color of the list, else the active color.
- **Screenshot:** made smaller on the device first, to 300 KB or less, its location and camera details dropped. It then shows as a thumbnail (`--feedback-screenshot-preview`) with its size and **Remove**. One that can't be made small enough, or read, says so under the field; the report can go without it.
- **Also sent** is folded at first. Open, it lists on `surface` every value the Report carries, exactly as sent.

## States

- **Invalid:** Send with a required field empty, or an email not shaped like one, sends nothing and shows the error under the field.
- **Sending:** Send is disabled and says so.
- **Sent:** the sheet closes and a toast thanks. It gives no issue number, as the reporter can't follow it. When only the screenshot was lost, a `warning` toast says that instead.
- **Not sent:** every field is kept, and a `danger` notice says why (switched off, offline, too many, or anything else; with the wait where the server gives one) and offers **Copy report**.

## Behavior

- Cloudflare's check runs unseen from the moment the sheet opens, so its answer is ready by Send. It shows only if it asks the person something.
- **Copy report** puts the Markdown the issue would have held on the clipboard. The same function builds both, so they never differ. A line says whether the copy worked.
- **Closing** with something written or attached asks first, and keeping it is the default. The email and the language alone don't count as written.
- Signed in, Email starts as the account's address, an ordinary value to change or clear, and its hint says where it came from while it is still that address.
