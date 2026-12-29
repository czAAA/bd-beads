# SignIn: how a Guest signs in, and the privacy policy page (`src/components/shell/SignInPanel.vue`, `src/components/ui/GoogleMark.vue`, `src/components/shell/PrivacyPolicy.vue`)

A Subpanel the Menu's Sign in row pushes (MenuPanel card): no page and no modal. The first Google sign-in with an unknown email makes the account, so nothing says "sign up".

## Look

One column, top to bottom:

1. A refusal, only right after a try that failed.
2. What signing in is for (`body`, `muted`). It says that Projects stay on the device, so nobody expects them to follow.
3. **What openbeads keeps,** in plain sight above the button with a heading's weight (`title`): a list on `surface`, `radius-md`, one checked row for each thing kept, then a line that nothing else is, and the Privacy policy link, which opens in a new tab so the editor stays. Storing one more thing adds a row here and a line to the policy.
4. Cloudflare's check, only when it asks the person something.
5. The Google button, and under it that the first time makes the account.

**The Google button** is a secondary Button, `--field-height` tall and as wide as the panel, in the theme's own colors. Google's "G" (`--google-mark-size`) is the one company mark in the app and the one place a color is not a token: Google requires its own four colors, unaltered in every theme and state, never recolored or dimmed. It is not an `AppIcon`.

## States

- **Busy,** from the press until the page leaves: loading beads, the mark, "Opening Google…" in `muted` on `surface`. A press made before the check has answered waits for it, busy; the button is never disabled as the panel opens, so focus can enter on it.
- **It always comes back.** The check has 20 seconds from the press, not counting the time it asks the person something. A check whose script never loaded answers at once. A page still here and in view 10 seconds after it left for Google is given up on. Each ends with the button working again and the reason on top.
- **Refused:** the reason as a notice, with no close. `info`: the person said no at Google. `danger`: something failed, or the check could not load. `warning`: new accounts are paused, or Google did not open.
- **Signed in:** the Menu opens on the Account section, with no toast.
- **No backend:** the Menu's row shows a toast and this panel doesn't open (Message card).

## Behavior

- A press starts a full-page redirect; the open Project is untouched, as it is saved on its own.
- Cloudflare's check runs unseen. Its script loads only as this panel opens, so a Guest who never opens it makes no outside request. When it does ask, its own widget shows right above the button it holds back, under one line.

## The privacy policy page

`/privacy/`, on `canvas`, one centred column at most `--privacy-measure` wide. It is in English only, so its words are the ones the maintainer checked; in any other language a line above the title says so, in that language. It says only what the app does today, and what an account keeps is the same as the list above. It ends with a way to the Homepage.

## Accessibility

- Focus enters on the Google button. The mark is hidden from screen readers; the label is the name.
- A refusal is announced once (`role="alert"`), and so is the button turning busy.
