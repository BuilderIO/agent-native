# draw.io Desktop

The Store downloads the unchanged, notarized [32.8.8 arm64 DMG](https://github.com/jgraph/drawio-desktop/releases/tag/v32.8.8) on Apple silicon with macOS 13 or later. The [Desktop source](https://github.com/jgraph/drawio-desktop/tree/d322c06e40e3760309ca55fbd6c8d4b062ec82d7) is GPL-3.0-only. The [editor](https://github.com/jgraph/drawio#license) is Apache-2.0 with separate terms for artwork, templates and trademarks. The Store uses original icons. No affiliation or endorsement is implied.

Desktop uses its own Electron user data directory and disables in-app updates. The Store verifies the download size, SHA-256, signing team, bundle identity and Gatekeeper assessment. The app opens in a separate window. The upstream MCP tools for creating diagrams do not control this window. Native assistance depends on the existing macOS permissions.

## Review saved diagrams

The upstream build accepts bundled plugins only. These independent menu bar tools appear while the Store copy is active. Choose saved .drawio files explicitly. Neither tool reads the current selection or writes to the diagram. Use the arrow keys to move between results and Escape to close. Save and run again after editing.

- **Check loose connectors** flags free endpoints within 12 diagram units of a shape’s rectangular boundary. Check the page, coordinates and suggested shape before dragging an end into place. The estimate ignores rotation, relative ports and nonrectangular outlines. Some decorative lines may be intentional.
- **Compare revisions** takes an earlier and a newer save of the same diagram. It matches page and cell IDs, then lists added or removed pages and cells, page renames, label changes and reconnections. It ignores formatting and movement. Separate Visio imports can regenerate IDs.

## Gallery source

[Northstar](Northstar.drawio) has two pages with grouped steps. On Order flow the line from Ship order ends seven units short of Notify customer. Returns has a connected control. [The next save](Northstar-v2.drawio) connects that line and changes Backorder to Wait for stock.

[Northstar.vsdx](Northstar.vsdx) is the all-pages export from the bundled editor. [The reimport](Visio-import.drawio) uses a zero-size vertex at the loose end. The Swift tests exercise both encodings. The Store gallery shows the original in the bundled editor running offline in Chromium. The tool images are 2× light and dark captures of the SwiftUI result views.
