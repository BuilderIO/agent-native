# PDF page order

Open **File → PDF page order** or find it in Actions. Select frames first to start with just those checked. Otherwise all visible top-level frames on the current page start checked.

Check the frames to include. Sort by frame name, restore canvas order or use the arrows to move individual pages. **Export PDF** writes one file. Cancel or press Escape to discard the list. Removing the mod leaves the artwork and ordinary PDF export unchanged.

Automation can pass an ordered `frames` array of distinct frame IDs to `file.exportFramesPdf`. Omit it for standard export. Hidden, nested and off-page frames are refused.

Figma Design already [exports PDFs](https://help.figma.com/hc/en-us/articles/13402894554519-Export-formats-and-settings-for-static-designs). Its documented export settings do not list a custom page queue. [Third-party plugins](https://www.figma.com/community/plugin/1666100489913487932) also offer ordering. This mod works in FigCraft.
