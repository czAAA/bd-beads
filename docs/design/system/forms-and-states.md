# Forms and states

How the app asks for input, and what every part shows when it is empty, waiting or has failed.

## Which control

- **Two or three choices that are always in view:** a [SegmentedControl](components/SegmentedControl/README.md). **More, or a row in a panel:** a PanelPicker ([MenuPanel](components/MenuPanel/README.md)), never a native select.
- **On or off, at once:** a [Switch](components/SwitchAndFileButton/README.md). **A tick read later:** a [Checkbox](components/Checkbox/README.md).
- **A counted number:** a [Stepper](components/Stepper/README.md), or a [ValueSlider](components/ValueSlider/README.md) over a range. **Free text:** a [TextField](components/TextField/README.md).
- **A file:** a [FileButton](components/SwitchAndFileButton/README.md), its limits written under it where it stands in a form.

## Form rules

- The label sits above the field, "optional" right of it, the hint under it.
- An error says what to enter, not what went wrong ("Enter a height.").
- **A control that is off says why:** in its Tooltip, or under it where it can have none.
- **Help read once** is behind an Info button ([Button](components/Button/README.md)). A line stays under a control only when it says something that changes. The same help in two places, a dialog and a section's Info, is one string.
- A form's primary action fills its width. In a question Cancel stands left of the answer.

## Empty

- Say what is missing and what to do next, in one `muted` or `body` line.
- An empty panel keeps its header, and offers no fold or button for what isn't there.
- **No Frame is a state, not an error:** each place that needs one says so in one line and offers the way to it.
- **No Project open:** [EmptyCanvas](components/EmptyCanvas/README.md). **An empty Project:** [FirstRunHints](components/FirstRunHints/README.md).

## Loading

- Nothing shows for waits under `loading-delay`. The one exception is a pressed button, which answers at once.
- Of unknown length: three beads. A known share: a track. The words say what is happening ([Loading](components/Loading/README.md)).

## Errors and results

- An error stays beside what caused it: at the field, or in the panel the action was in. What comes from no one place, a file picked or dropped, answers in a toast ([ImportResult](components/ImportResult/README.md)).
- Only what affects the whole library uses the notice row above the canvas box ([SaveStates](components/SaveStates/README.md)).
- Every error offers the way out when there is one.
- A result that needs no action is a short toast and goes by itself.
