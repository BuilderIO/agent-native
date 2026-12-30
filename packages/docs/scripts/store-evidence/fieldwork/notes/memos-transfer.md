# Taking notes and photos out of Memos

On December 20, 2026 we checked how the Store handles a Memos 26.11.3 export. The app’s [export command](https://github.com/usememos/memos/blob/26.11.3/web/src/lib/memo-export.ts#L32-L43) checks the server first and then requests a ZIP from a file URL on the local server. The Store’s download handler blocked that kind of request in an isolated check, even when we supplied an approved filename. A permitted download from an in-memory file passed as a control.

We ran the desktop handler with simulated download events. We didn’t launch a notebook, download real notes or test a restore. A message saying the export started is insufficient evidence that the file was saved.

## What to keep

[Copy Content](https://github.com/usememos/memos/blob/26.11.3/web/src/components/MemoActionMenu/hooks.ts#L123-L126) copies the Markdown text. Keep your own copies of attached photos and documents. For a note you want to edit, use [Copy as Markdown in Apple Notes](https://support.apple.com/guide/notes/import-export-and-print-notes-not201900c07/mac) and paste the text into a new memo. The [Memos importer](https://github.com/usememos/memos/blob/26.11.3/web/src/components/Settings/MemoExportSection.tsx#L117-L205) expects a Memos archive.

## Separate reading check

On December 19, we opened a public checklist on a separate local Memos 26.11.3 server. The heading and final item appeared in five fresh browser sessions without signing in. The [synthetic checklist](fixture.md) and [observations](memos-runs.json) cover reading a public note only.
