# FeedbackSheet

The one modal through which a beader sends a **Report** to the maintainer, with no account (ADR 0081, spec 0698, ticket 0700). It is the Modal card at the `panel` width (560px; the screen less 24 a side on a phone, scrolling inside), in the confirm dialogs' shell: focus is trapped, Escape and the scrim cancel, focus returns to what opened it. Nothing of a Project and no device id is ever sent; one screenshot only if the person attaches it (ticket 1180).

## Three Report kinds, three ways in

| Kind | Opened from | Title | Fields, in order |
|---|---|---|---|
| general | Menu, Help: **Send feedback** (`message` icon, after Keyboard shortcuts; on the Homepage too) | Send feedback | Message (required) |
| translation | Menu, Help: the link **Report a translation problem** right under Send feedback | Report a translation problem | Language (the app's language, changeable), Text as shown (required), Should say, Note |
| bead-color | The Bead colors list's foot row **Wrong or missing color?** (BeadColors card) | Report a bead color | Problem (Wrong color \| Missing color), Brand and catalog (read-only), Code, Looks like, Note |

Every kind then has **Screenshot** (optional): a small secondary file button, "Attach screenshot", with the hint "One picture. It is made smaller on this device first, and its location and camera details are dropped." A picked picture is shrunk on the device to 300 KB or less and shows as a `--feedback-screenshot-preview` (3.5rem) square thumbnail (`radius-sm`) with its size in KB (`meta` / `muted`) and a **Remove** link; it is never taken from the Project by itself. A picture that can't fit shows, as the field's error, "This picture is too detailed to attach. You can send the report without it." Every kind then has **Email** (optional), then **Also sent**. Signed in, Email starts as the account's email, an ordinary value that can be changed or cleared, and its hint reads "From your account. Only to ask you about this report." while the field still holds that address (tickets 1087, 0078).

## Layout

- Under the title, one `body` sentence saying what to write for the kind; then the fields, 16 apart, each a TextField card field with its label, "optional" where it is, hint and error.
- **Message** and **Note** are multiline TextFields that start `--feedback-message-height` (7.5rem, about five lines) and `--feedback-note-height` (4.5rem, about three lines) tall and can be pulled taller. Message and Note take up to 2,000 characters, every other field 200, the email 320.
- **Language** is a ChipRadioGroup of the seven languages, each by its own name. **Problem** is a SegmentedControl. **Brand and catalog** is plain `control` text: what the Bead is, not typed. **Code** starts from the highlighted catalog swatch (the row last focused in the list) or else the active Palette color's code; **Looks like** takes words or a hex, its hint says so.
- **Also sent** is a small `in-box` button with a chevron (`aria-expanded`), folded when the sheet opens. Open, it shows on `surface`, `radius-md`, padding 8 12, one row per value the Report carries, the label in `meta` / `muted` and the value in `meta` / `ink` at the right: Version, App language, Browser, System, Window size; a translation adds its Language; a color adds Brand, Catalog, Code, Stored hex and Swatch letter (those it has). The values are exactly what is sent. Under them, in `small` / `muted`: "Nothing from your Projects, and nothing that identifies this device. A screenshot goes only if you attach one."
- Actions: Cancel (`in-box`) and **Send** (primary), which reads "Sending…" and is disabled while it sends.

## Sending

- Turnstile renders invisibly as the sheet opens (it shows only if Cloudflare asks the person something), so its token is ready by Send.
- Send with a required field empty, or an email not shaped like one, sends nothing and puts the field's error under it ("Write a message.", "Enter the text as it shows.", "Enter an email such as name@example.com.").
- **Sent:** the sheet closes and a toast says "Thanks, your report was sent". No issue number: the reporter cannot follow it. When the text arrived but the screenshot could not be stored (ticket 1430), the sheet closes the same way and a `warning` toast says "Your report was sent, but the screenshot didn't get through" instead.
- **Not sent:** every field is kept, and a `danger` Message (notice placement, no close) says why, with **Copy report** as its link action:
  - switched off: "Sending reports is switched off for now. Try again in 15 min." (the Worker's `Retry-After`);
  - offline: "You are offline. Your report stays here: send it once you are back online, or copy it.";
  - too many: "Too many reports at once. Try again in 60 s." (its `Retry-After`);
  - anything else: "The report could not be sent. Try again later, or copy it."
- **Copy report** puts the full Markdown the issue would have held on the clipboard (its title as a heading, then the body), built by the same function the Worker uses, so the two never differ. A `small` line under the Message says "Report copied." (or that the browser refused).

## Copy

English above; every language in `copy/account.md` (Feedback sheet copy).

Hand-written from spec 0698 and ticket 0700; the Vue component `FeedbackSheet.vue` is the real thing.
