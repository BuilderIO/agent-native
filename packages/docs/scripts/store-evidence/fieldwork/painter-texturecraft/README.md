# Substance 3D Painter and TextureCraft on a Mac

**TextureCraft created a project and baked its maps sooner than Substance 3D Painter.** Painter exported the textures in about half the time.

We ran the Mac apps of Substance 3D Painter 12.2.1 and TextureCraft 0.7.4 on one Mac mini with an Apple M4 chip, 16 GB of memory and macOS 26.6.2, on December 27, 2026. We made a test sphere with three texture sets. The low-detail model has 12,288 faces and the high-detail one 589,824. The jobs were creating a project at 4,096 pixels from the low-detail model, baking the normal, ambient occlusion and curvature maps of all three sets at 4,096 pixels without anti-aliasing, and exporting 18 PNG files at 4,096 pixels and 8 bits. We closed and reopened each app before every job. Each clock starts at the press that starts the job and stops at the last change on screen, or, for the export, when the last file is written and the app shows it has finished, whichever is later. We alternated which app went first and used the middle time for each job. Baking ran three rounds. The other two jobs ran five, because Painter’s times varied by more than 15%. Each app gets a tenth of a second per job without a deduction.

Painter baked on the processor, because it doesn’t offer baking on the graphics chip of this Mac. TextureCraft baked on the graphics chip. TextureCraft’s very first project took about 3 seconds, while it prepared its graphics shaders once. The times here are for later projects, and we didn’t measure Painter’s first use. TextureCraft’s 18 files were 26% larger in total, because it also fills the empty parts of some maps. ArmorPaint and Material Maker were timed on Linux, Painter and TextureCraft on a Mac.

## Every counted round, in milliseconds

| Job              | App          | Rounds                       |
| ---------------- | ------------ | ---------------------------- |
| Create a project | Painter      | 1141, 1348, 1110, 1146, 1110 |
| Create a project | TextureCraft | 488, 489, 495, 496, 499      |
| Bake the maps    | Painter      | 39611, 40096, 40379          |
| Bake the maps    | TextureCraft | 23580, 23456, 23496          |
| Export 18 files  | Painter      | 1696, 1715, 2610, 1748, 2558 |
| Export 18 files  | TextureCraft | 3417, 3389, 3466, 3429, 3397 |

Two of Painter's export rounds include a late redraw of its window. The middle of the five rounds is 1748 ms.
