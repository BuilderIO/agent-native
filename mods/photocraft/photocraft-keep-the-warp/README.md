# Keep the warp

Replace the picture in a warped smart object and keep the bend.

## Behavior and checks

Select the warped smart object in a PSD and choose **Replace Contents**. Pick a new picture with different dimensions. Check that it follows the same curve. Undo and redo the swap, then save and reopen the PSD. Repeat with a flat smart object.

The wave uses a 4 × 2 mesh. The patch also handles 2 × 4 meshes and the standard 4 × 4 mesh. Eight-point meshes with other dimensions are unsupported: they behave exactly as in stock PhotoCraft (the warp is not read). The resize adjustment applies to Replace Contents. Relinking a file or saving edits to its contents uses PhotoCraft’s usual behavior.

Run `cargo test --locked -p photocraft-io --lib linear_axis` and `cargo test --locked -p photocraft-engine-core --lib smart_cmds`.

## Source and adaptation

- `crates/engine-core/src/cmd/smart_cmds/contents.rs`
- `crates/engine-core/src/cmd/smart_cmds/tests.rs`
- `crates/io/src/blocks.rs`

Apply `changes.patch` to a disposable copy of the pinned source with existing mods and local edits. If a file moved, match the surrounding code before adapting the patch. Preserve unrelated edits. To remove the mod, restore the previous edition and reopen a copy of the document.

## Credits and license

The screenshots and clip show PhotoCraft with these edited images:

- Bug Nebula (NGC 6302): ESA/NASA & Albert Zijlstra, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), edited. https://esahubble.org/images/heic0407a/
- Messier 17: European Space Agency, NASA, and J. Hester (Arizona State University), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), edited. https://esahubble.org/images/heic0305a/

The interface uses Inter and JetBrains Mono by their respective project authors (SIL OFL 1.1), Lucide icons by Lucide contributors (ISC) and Feather icons by Cole Bemis (MIT). See [PhotoCraft’s asset credits and licenses](https://github.com/storytold/photocraft/blob/3d66f4ef4448acd3ff969884df052d4b8cacf2f7/ATTRIBUTION.md).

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
