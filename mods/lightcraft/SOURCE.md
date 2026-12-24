# LightCraft

This unofficial web build uses [LightCraft](https://github.com/storytold/lightcraft/tree/v0.23.0) from `v0.23.0`, revision `4ddea79fae78d10b3d2b86ac108a26fa9ed01581`. LightCraft and these changes are distributed under the [MIT License](https://github.com/storytold/lightcraft/blob/v0.23.0/LICENSE). The upstream project does not maintain this edition.

## Base patch: `001-export-memory.patch`

Lowers full-size RAW export peak memory so large photos (45, 51 and 61 MP) and multi-photo batches export cleanly within WebAssembly's 4 GiB address space, and ensures batches recover cleanly if an individual photo cannot fit.

- **Owned export render & early buffer release** (`crates/pipeline/src/lib.rs`, `crates/engine/src/media/render.rs`, `crates/engine/src/export/prepare.rs`, `crates/engine/src/export/encoding.rs`): consumes the decoded source in place, drops `Prepared` before finishing/encoding, and encodes owned buffers without cloning.
- **Conditional horizontal stripping for noise reduction** (`crates/pipeline/src/local.rs`, `crates/raster/src/blur.rs`): keeps ordinary exports unstripped at full speed (up to 1 GiB extra NR memory on WebAssembly, ~15.8 MP for joint colour NR; up to 4 GiB on native) and switches to bit-for-bit identical horizontal strips above the threshold. Includes banded `output_sharpen` adapted from upstream LightCraft MIT commit `7ed12e06` and banded `gaussian_taps`.
- **Stepped web batch export with on-demand browser storage reload & cleanup** (`crates/engine/src/export/{batch.rs,place.rs}`, `crates/ui-egui/src/{services.rs,export_task.rs,control.rs}`, `apps/lightcraft-web/src/{store.rs,web.rs}`): waits asynchronously for each photo's original to reload from OPFS/IndexedDB one at a time (solving the 768 MiB cache eviction limit for large RAW batches) while keeping progress visible and Cancel responsive, then releases each finished original and decoded source before starting the next photo. Isolates per-photo preparation and runtime errors (adapted from upstream LightCraft MIT commit `c0bd4cc1`).
- **Accurate failure reporting** (`crates/ui-egui/src/{export_task.rs,panels/grid.rs,menus/run.rs}`): reports the exact number of exported photos and names failed files across both stepped/background and foreground/preset export paths.
- **Web memory safety net** (`crates/engine/src/memory.rs`, `crates/engine/src/export/prepare.rs`): recognizes a 3 GiB usable WebAssembly limit, counts all evaluated masks (matching `masks::evaluated` / `masks::max_masks`) plus originals still held in memory, and refuses exports that still exceed the limit with LightCraft's own `"choose a smaller size"` notice instead of crashing.
- **Tests** (`crates/engine/tests/export_memory.rs`, `crates/ui-egui/src/export_task.rs`, `apps/lightcraft-web/src/store.rs`): bit-for-bit parity across the strip switch point, measured peak memory, stepped storage reload and cancel, failure isolation and toast reporting, and memory preflight coverage.

Optional mods in this folder include [Focus Peaking](lightcraft-focus-peaking/README.md), [Blink Compare](lightcraft-blink-compare/README.md) and [Darkroom](lightcraft-darkroom/README.md).
