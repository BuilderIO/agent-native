# Local File Mode Reference

Content has one database-backed document model with optional folder sources.
This file covers the folder-source workflow, the manifest/CLI bridge, and
local MDX components in full; the `content` skill's "Local Folder Sources"
section is the short version.

## Local folder sources

The `/local-files` view links one or more browser or Agent-Native Desktop
folders to SQL-backed documents. The UI uses folder rows: **Pull** calls
`sync-local-folder-source`, **Check** runs the same action with
`dryRun: true`, and **Push** uses the source-scoped `export-content-source`.
Imported files become ordinary SQL documents in the target space's canonical
Files collection. Saving or pushing a page into a file that already exists
keeps that file's own frontmatter and Markdown and changes only the lines the
page's edits touched. Preserve frontmatter `id` across renames; missing files
and concurrent changes become reviewable incoming change sets instead of
silently deleting or overwriting a page. A folder linked with
`truthPolicy: "source_primary"` owns its pages' title, body, description and
place: only the folder sync, and the editor on the device that wrote the file,
change them, and ordinary writers refuse with `SOURCE_READ_ONLY` (409). A
device or browser without that folder shows the last synced copy read-only,
even when another folder there has a file at the same path. SQL stores only
opaque connection identity, relative paths, and hashes. Disconnecting a folder
keeps both the Content pages and disk files.

An open page backed by a linked file takes a change made outside Content in
place, keeping focus, the cursor and Undo. A Desktop folder reports the change
as it happens; a folder picked in the browser is read again when the window
regains focus or the page becomes visible. The page waits while the person is
composing a word or typing a slash command. When the person has unsaved
typing, when both sides renamed the page differently, or when the editor can't
hold the new text, the page keeps its own text and shows a banner offering the
file's version instead. A title renamed in Content while the change waits is
kept and saved over the new body.

When the file behind a `truthPolicy: "source_primary"` folder's page is
deleted or moved out of the folder, the sync moves the page to Trash with
`trashOrigin: "local-folder"`, which takes it out of Files and search. Only
that page moves: when pages that stay sit under it (sub-pages made in Content,
or pages whose files are still there), it becomes an ordinary page outside the
folder instead. A file the read lists but can't import, such as one with
invalid frontmatter or one over 2 MiB that the reader reports in
`skippedPaths`, keeps its page as it was, and a read that lists no files
changes no page. The page comes back from Trash when a file with its
frontmatter `id`, or one at its old path, returns to the folder whose sync
moved it there; a file naming it in another folder is reported as skipped and
leaves it in Trash. An editor that saves by deleting and recreating a file can
catch a sync in between, which moves the page to Trash until the next sync
brings it back. Restoring it from Trash makes it an ordinary page outside the
folder and never recreates the file.

## Temporary working copies

A Git worktree an agent opens in Agent-Native Desktop with
`content_open_local_working_copy` is a temporary working copy. It stays on
the computer that opened it: its Files tree and pages come from Desktop's
content-files bridge inside the Desktop window and never reach SQL, so other
devices and browsers don't show it and it can't be shared. Its pages open on
`/working-copy`; which copy and page are open stays in the window, never in a
URL, navigation state, analytics or session replay. It appears only in the
working-copy switcher above its repository's main-folder Files tree, and the
copy's own tree replaces that tree only while one of its pages is open. A page
edit writes the file through the bridge with the revision the page read;
comments, sharing, history and collaboration don't apply, references to other
files resolve within the copy, and images and media can't be added. "Ask
agent" on a block still sends that block's text to the agent.
`connect-local-folder-source` and `sync-local-folder-source` refuse a
temporary working copy. When its folder disappears or its grant is revoked,
Content drops its pages, says "Working copy no longer available", and returns
to the main folder; a bridge that only refuses for a moment, such as while
another app is in front, keeps the copy and any unsaved edit. Choosing a
working copy's folder with Choose Folder makes it an ordinary persistent
folder. Pages an earlier release
synced for a temporary working copy move to Trash (`trashOrigin:
"local-folder"`) and are reported as `retired` the next time the main folder
syncs; no file on disk changes.

## Manifest/CLI bridge

`agent-native content local-files <target>` remains as a compatibility
spelling, but it launches normal database-backed Content. `agent-native.json`
declares `source.type: "local-folder"` and an opaque `connectionId`; it does
not select a separate application mode. The trusted local server bridge
materializes that source through `sync-manifest-local-folder-source`.

Launch Content directly against a local folder or file with:

```bash
agent-native content local-files docs --profile docs/no-bookkeeping
agent-native content local-files docs/guide.mdx --profile docs/no-bookkeeping
```

Minimal `agent-native.json`:

```json
{
  "version": 1,
  "apps": {
    "content": {
      "mode": "local-files",
      "profile": "docs/no-bookkeeping",
      "roots": [
        {
          "name": "Docs",
          "path": "docs",
          "profile": "docs/no-bookkeeping",
          "extensions": [".md", ".mdx"]
        },
        { "name": "Blog", "path": "blog", "extensions": [".md", ".mdx"] },
        {
          "name": "Resources",
          "path": "resources",
          "extensions": [".md", ".mdx"]
        }
      ],
      "components": "components"
    }
  }
}
```

In Local File Mode, use the normal document actions (`list-documents`,
`get-document`, `create-document`, `update-document`, `delete-document`)
instead of raw filesystem writes when operating through the app. To share a
local file, call `share-local-file-document --id <local-file-document-id>`
first; it creates or refreshes a database-backed copy and returns the
shareable document id. Provider sync such as Builder.io pull/push should
remain a Content-specific explicit sync action.

## Local MDX components

Local file workspaces can expose React components from the configured
`components` folder. Export PascalCase components such as `ImpactCounter`
from `.tsx` files, then use `<ImpactCounter />` in MDX or pick it from the
editor slash menu under Local components. Simple string props are previewed.
Components can export editable input metadata such as `ImpactCounterInputs`
with `string`, `textarea`, `number`, `boolean`, and `select` fields;
selecting the component in the editor shows a corner edit button that
rewrites the MDX props. JSX expression props are preserved in source but
shown as an unsupported preview.

## Reusable MDX references

Local-file MDX can embed another local document with
`<ContentReference sourcePath="./shared/example.mdx" />`. The editor resolves
`sourcePath` relative to the current file, previews the referenced MDX
read-only in place, and preserves the original tag in source. Use this for
reusable docs fragments instead of copy/pasting shared content.

## Builder Symbols

Builder MDX pulls preserve Symbol blocks as `<BuilderSymbol ... />`. When
Builder returns enriched symbol content, the pull also writes a referenced
`.builder.mdx` file under `content/builder/symbols/` and sets the Symbol
block's `source` attribute. Edit reusable symbol content in that emitted
source file; do not retarget `entry`, `model`, or `source` in the parent MDX
unless a dedicated Builder retargeting workflow is added.

## Builder source components

Builder CMS collection body hydration renders unsupported provider-native body
blocks as `<SourceComponent ... />` markers. These markers include
`mappingStatus` and `sourceEditState`: `mapped` / `safe-to-edit` content has
an explicit Markdown/NFM mapper, `preserved` / `needs-review` content keeps a
known Builder/source component intact for review, and `unknown` /
`preserved-only` content is an unmapped provider block that must round-trip
as-is. Treat source-component markers as read-only preservation anchors, not
editable local blocks. Agents may edit surrounding prose, but must not
delete, duplicate, move, or rewrite `rawRef`, `rawHash`, mapping metadata, or
marker ids unless a dedicated provider conversion workflow exists. Guarded
Builder write-back refuses missing, tampered, or structurally moved markers
so source-native components are not lost. Readable bodies hydrated before
source-component mapping may need a fresh Builder body hydration pass before
guarded push, because newly preserved markers are intentionally treated as
structure changes.

## Picked folders and components

Browser-picked folders can be the source of truth for `.md`/`.mdx` files, but
the browser does not expose an absolute path that Vite can compile. Component
previews from a picked `components/` folder require Agent-Native Desktop or a
local Content dev server. Desktop-selected folders register their workspace
path with the local dev server so Vite can import and hot reload
`components/*.tsx`.

## Agent component edits

Use `list-local-component-files` to find the registered workspace id, then
`write-local-component-file` to add or edit `.tsx`, `.jsx`, `.ts`, or `.js`
files under that workspace's `components/` folder. The Vite component
registry reloads after file additions/removals; edits to already-loaded files
hot reload through Vite.
