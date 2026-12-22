# Show backlinks

Open referring paragraphs from other pages in your notebooks that link to the current page.

- Right-click a page in the notebook tree or a paragraph on the canvas and choose **Show backlinks**.
- NoteCraft resolves every local link across open notebooks using its forward link resolver (`notecraft:/`, relative page paths, and moved-page `?id=` links) while ignoring external web URLs.
- Click any referring paragraph in the side panel to open that page and jump straight to the matching block.
- Click **Close** or press **Esc** to return to the stock layout with zero idle chrome.

## Source and verification

Apply `changes.patch` on top of the NoteCraft `v0.0.34` web build (`f3b267d4c2e13ea82058001ad140839b9d851b0e`). Open a notebook with pages linking to a shared plan page and an external web URL, run **Show backlinks**, confirm only local referring paragraphs appear, click a result to jump directly to the referring block, and press **Esc** to restore the stock workspace.
