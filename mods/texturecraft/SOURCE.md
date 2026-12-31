# TextureCraft source

The TextureCraft web editor built by `mods/build.sh` is a modified build of the
open-source [TextureCraft](https://github.com/storytold/texturecraft) texture
painter (`v0.7.3`, commit `ba453860ff28cca2a571b95cebbe19753a8713e5`). It is
not an official ArtCraft product.

TextureCraft is dual-licensed under the MIT License or the Apache License,
Version 2.0 (`MIT OR Apache-2.0`). The local patches in this folder are licensed
under `MIT OR Apache-2.0` as well, and `mods/build.sh` builds and distributes
the editor under the MIT License while retaining upstream `LICENSE-MIT`,
`LICENSE-APACHE`, `NOTICE`, `LICENSE-brand.txt`, `ATTRIBUTION.md`, and the
`craft-fonts` and `craft-i18n` notices.

- Upstream app: https://github.com/storytold/texturecraft
- Pinned release: `v0.7.3`
- Pinned revision: `ba453860ff28cca2a571b95cebbe19753a8713e5`
- Base patches:
  - `001-graphics-card-baking.patch`
  - `002-credit-line.patch`

## What `001-graphics-card-baking.patch` changes

- Bakes mesh maps on the graphics card in the browser through WebGPU. The
  native app already does this. The browser build used the processor for every
  map, on the thread that also draws the page, so the page stood still until
  each map was done.
- Waits for the graphics card without blocking the page, and gives the page a
  turn between batches when a map still needs the processor. Progress, Cancel
  and the rest of the window keep working during a bake.
- Gives baking a WebGPU device of its own. If the browser takes that device
  away during a bake, the processor finishes the work and the next bake asks
  for a new device.
- Falls back to the processor when the browser has no WebGPU, when a model is
  too large for the device, or when any step on the graphics card fails. If the
  card stops answering, baking stays on the processor until the page reloads.
- Frees the graphics memory of a bake as soon as the bake ends.
- Shares one baking routine between the browser and the native app. The native
  app's results and its existing tests stay the same.

## What `002-credit-line.patch` changes

- About says "Based on TextureCraft by the ArtCraft team." in place of "Made by
  the ArtCraft team and community.", because this is a modified build.
