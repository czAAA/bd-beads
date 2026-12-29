# ImportResult: what Import file answers (`src/composables/import/useImportFileFlow.ts`)

One toast, the same whether the file was picked or dropped anywhere in the app (Message card).

- **Result:** says where things landed, the Projects library or the Shelf. One Project is named and has **Open**; several are counted. Motifs beside Projects are added to the line; a file of Motifs alone says so in its own toast (Shelf card).
- **Error,** `danger`, says what the file is and what to do: a picture (it points to Convert image), a damaged Project file, or not a Project file at all.
- **Several files at once:** the ones that came in share one result; the ones that didn't are named together in one error.
- **A question comes first** where the import would replace something (ConfirmDialogs card).
