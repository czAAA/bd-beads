# Responsive

One layout at every width (ADR 0046): the canvas box fills the screen, the Canvas strip on top, the Tool pill floating over the drawing area. The width only decides how much room the canvas has, never which controls there are. Every tool and button is reachable at every size.

Devices (CSS px) the layout is checked on: iPhone 16e 390×844, iPhone 17 · 17 Pro 402×874, iPhone Air 420×912, iPhone 17 Pro Max 440×956, the same on their side (844×390, 956×440), iPad mini 744×1133, iPad · iPad Air 11″ 820×1180, iPad Pro 11″ 834×1210, iPad Air 13″ 1024×1366, iPad Pro 13″ 1032×1376, the same on their side, MacBook Air 13″ 1470×956, 24″ Full HD 1920×1080, iMac 24″ 2240×1260, 27″ QHD 2560×1440, 32″ 4K 3840×2160.

- **Nothing stands beside the canvas.** Everything but the tools and the strip lives in the panels under the strip's buttons, dropdowns on every screen, held off the screen's edge and scrolling inside the room below their button.
- **Wide screens:** the extra space goes to the Pattern, never to bigger chrome. Type and controls keep their size at every width.
- **Short of room,** each bar gives up its words before its tools, in the order its own card says.
- **Two exceptions change layout with the width:** Convert image, a form beside a live picture ([ConvertImage](components/ConvertImage/README.md)), and the pages outside the editor ([Homepage](components/Homepage/README.md), [Academy](components/Academy/README.md)).
- The `bp-*` tokens are the widths to use where a rule does need one.

## Zoom

- **Only the canvas zooms.** The browser's Page zoom is locked (ADR 0034), and ⌘ or Ctrl + plus, minus and 0 zoom the canvas.
- The Zoom floor is the same on every size (ADR 0033): pinch, wheel, zoom out and Fit all reach it, and Fit never goes past 100%. The rulers thin their numbers instead ([Rulers](components/Rulers/README.md)).
- Fit shows the Frame, or every piece when there is no Frame.

## Longer text

Russian runs about a quarter longer than English: size controls for it.

- **Text wraps rather than truncates.** Only a name the maker typed may end in an ellipsis, whole in its Tooltip.
- **A word is never cut or shrunk to fit.** A SegmentedControl's labels wrap to two lines, and every segment keeps the same height. A row grows with its content and never has a fixed height.
- Icon-only bars (the Tool pill, the Selection bar) have no words to fit.

## Input, not width

`@media (pointer: coarse)` decides, at any width.

- **Hit areas:** a control keeps its drawn size and gets a `touch-target` hit area. Tool tiles and swatches are their own.
- **No two hit areas lie over each other.** Controls closer than `touch-target` are spaced apart, drawn wider, or each its own hit area. A browser test measures them (`src/testUtils/hitAreas.ts`).
- **The exceptions:** rows that touch (panel rows, a PanelPicker's items, What's inside's chapters) are `panel-row-touch`, each whole row its hit area, and the small buttons on a row `picker-height-touch`. The Mirror bar short of room and the Canvas strip on its last step before it scrolls keep their full height but narrow their buttons ([ContextBar](components/ContextBar/README.md), [CanvasStrip](components/CanvasStrip/README.md)).
- **Nothing is hover-only.** A Tooltip opens on a long press, and the release of that press presses nothing, so reading a name never runs it. An Info button's note, and a disabled control's reason, open on a tap and stay until the next tap, which still does what it was aimed at. There is no hover paint preview.
- **Key chips follow the device:** shown with a hovering fine pointer or once a real key is pressed. The switch in Keyboard shortcuts overrides it.
- **Two fingers move the canvas** and a pinch zooms; one finger uses the tool. A stroke on the drawing surface never scrolls the page (`touch-action: none`).

## Screen edges and height

- `viewport-fit=cover`: the canvas pads by the top and side safe areas. The canvas box runs to the bottom edge, its foot holding only `env(safe-area-inset-bottom)`, so nothing of a Frame's sheet sits under the home indicator.
- The shell is `position: fixed; inset: 0`, as `100dvh` can fall short of the screen on iOS and show a band of page.
- The editor never scrolls as a page; only panels and the Canvas do.

## Performance

The drawing surface resizes once the layout settles, never on every scroll or animation frame. What opens over it moves with `transform`, so the canvas doesn't resize (ADR 0018).
