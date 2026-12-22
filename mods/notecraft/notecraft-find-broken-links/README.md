# Find broken links

Scan your notebooks from search and list unresolved local link targets without creating new pages.

- Open notebook search and click **Find broken links** to inspect the active search scope (all notebooks, current notebook, section group, section, or page).
- NoteCraft checks every local link read-only and lists missing or out-of-notebook targets while ignoring external web URLs.
- Click any item in the side panel to open its source page and jump to the paragraph holding the broken link without creating missing pages on disk.
- Click **Close** or press **Esc** to return to the stock layout.

## Source and verification

Apply `changes.patch` on top of the NoteCraft `v0.0.34` web build (`f3b267d4c2e13ea82058001ad140839b9d851b0e`). Open notebook search in a workspace with valid local links, external web links, and unresolved local targets, click **Find broken links**, confirm only unresolved local targets appear and zero new pages are created on disk, and press **Esc** to close cleanly.
