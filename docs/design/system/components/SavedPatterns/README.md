# SavedProjects

The fourth box of the left column: the five most recently saved Projects as round thumbnails, expandable to all.

- Expandable panel (see BeadsNeeded): title "Saved Projects" (`library` icon), meta "5 of 12" (`meta-small`), Expand button. Collapsed body 104px.
- **Thumbnail grid:** 5 columns, row gap 12, column gap 8 (ticket 175: at 4px the names ran together and read as no gap at all). Each cell: a 44px circle on `elevated` holding the Project's own 36px thumbnail, then 6px down its name (`small`, max 58px wide, one line, cut with an ellipsis) and size (`meta-tiny`, `muted`).
- **The open Project:** ring `0 0 0 2px panel, 0 0 0 4px accent`; its name in `accent`.
- **Remove:** a 20px round × (`panel` fill, 1px `line-strong`, icon 11) at the circle's top-right, shown on hover or keyboard focus.
- **Expanded footer:** 1px `line-soft` rule, 12px above and 14px inside: Export Project file and Save all Projects to a Project file (secondary in a box, 32px, 13px text). As built in the Projects library: Open Project file and Save all Projects to a Project file (MenuPanel card; ticket 0859, the file's one name).
- The consumer provides the thumbnails; the preview's striped circles are placeholders.
- **No Frame (v16):** a saved Project with no Frame shows "no Frame" where the size goes (`meta-tiny`, `muted`). Its thumbnail is drawn from every Piece on the Canvas; with a Frame, from the Frame.
- **A pick:** a thumbnail (or a row of the Projects library) opens its Project at once; "Switch Project?" is asked only while the last save failed (ticket 0860, ConfirmDialogs card). A Project file whose name is taken joins under the next free number, so no two Projects share a name.

**Superseded (ticket 0553):** saved projects are listed in the Projects library subpanel of the Menu (MenuPanel card), one PanelListRow per project. This card stays as the record.

Hand-written from DESIGN.md §5.8 and §5.9; static rendition.
