# Smooth brush

Draw quick curves with a small brush with fewer visible corners in the line.

## Behavior and checks

Pick a small hard brush with smoothing at 10%. Draw quick loops with the mouse. Check that the curves come out rounder and the line keeps up with the pointer. Then draw a sharp corner, a Shift-click line and a Pencil line. Straight segments should stay straight; a sharp corner may be slightly rounder.

PhotoCraft joins mouse positions with straight lines, so a fast stroke shows corners. This patch curves the line between smoothed samples while keeping PhotoCraft's own smoothing timing, catch-up, and stroke endpoints intact. Quick movements can curve even at 0% smoothing. Pausing or holding the pointer still ends the current curve, so very slow strokes can look like the regular brush. Pencil lines are not curved, and straight segments of sharp turns stay straight (the corner itself may be slightly rounder).

With Spacing off or Build-up on, PhotoCraft uses its usual brush strokes. Try both settings with a short pause in the middle of a stroke and compare the result with the mod off.

Draw one very slow and one very fast stroke too. Try a pen if you have one, including pressure. Undo a stroke and compare the photo with the original.

Run `cargo test --locked -p photocraft-paint`.

## Source and adaptation

- `crates/paint/src/dynamics.rs`
- `crates/paint/src/dynamics/freehand.rs`
- `crates/paint/src/lib.rs`
- `crates/paint/src/render.rs`

Apply `changes.patch` to a disposable copy of the pinned source with existing mods and local edits. If a file moved, match the surrounding code before adapting the patch. Preserve unrelated edits. To remove the mod, restore the previous edition and reopen a copy of the document.

## Credits and license

Based on [PhotoCraft 0.24.6](https://github.com/storytold/photocraft/tree/3d66f4ef4448acd3ff969884df052d4b8cacf2f7) by the ArtCraft Team and PhotoCraft contributors. PhotoCraft offers MIT or Apache-2.0. This patch uses the MIT option. Keep the upstream NOTICE, licenses and ATTRIBUTION.md with the app.

```text
MIT License

Copyright (c) 2026 ArtCraft Team and the PhotoCraft contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
