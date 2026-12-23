# Compositor PSD import - inner-decoder benchmark (not app UI)

Real upstream code from [robbietilton/Compositor](https://github.com/robbietilton/Compositor) at commit `cabf6f4beb7b8f447ad19791139629da1f31a6fd`, extracted via raw.githubusercontent.com and compiled standalone with `swiftc -O` on macOS. Timed entry point is only `PSDReader.read(Data) -> PSDDocument` (header, layer records, channel decode including PackBits/ZIP, assembly, plus `PSDText.parse` / `PSDEffects.parse` / `PSDVector` calls inside the reader). File loading is outside the timing. This does **not** test the Compositor app UI, `PSDDocumentBuilder`, or conversion to `ImageLayer`.

## Reproduce

```sh
# From this directory, after downloading the PSDs in the parent directory
bash reproduce.sh ../input ./results.json
```

Requires macOS + Xcode Swift toolchain, `curl`, `python3`. The script downloads the 8 verbatim upstream files listed below into a temp dir, adds embedded leaf-type shims (`Shims.swift`: data holders such as `LayerAdjustment`, `LayerEffects`, `LayerTextStyle`, `PaletteColor`, plus minimal `BrushRaster`/`EditorSession` render helpers used only by vector/text rendering paths that `PSDReader.read` does not exercise for rendering), compiles, runs 1 untimed warmup + 5 timed trials per file, reports the median, and merges `sources.json` metadata if found. No installs outside the temp dir; no app is launched.

Verbatim upstream files: Compositor/IO/PSD/PSDReader.swift, Compositor/IO/PSD/PSDChannelCoder.swift, Compositor/IO/PSD/PSDTypes.swift, Compositor/IO/PSD/PSDEffects.swift, Compositor/IO/PSD/PSDVector.swift, Compositor/IO/PSD/PSDText.swift, Compositor/IO/CMYK.swift, Compositor/Document/DocumentLimits.swift (from `Compositor/IO/PSD/`, `Compositor/IO/CMYK.swift`, `Compositor/Document/DocumentLimits.swift`).

## Result: 23 ok, 3 failed, 0 partial (of 26 files, 169 layers decoded in ok files)

Limits enforced by the decoder (`DocumentLimits`, also in `results.json`): max side 30000 px, max surface 200000000 px, document pixel budget 800000000 px on this machine, max 10000 layers/file, depth 8 or 16 only, color modes 3 (RGB) or 4 (CMYK) only.

The 3 failures are exactly the depth-32 fixtures in `sources.json` (`300dpi`, `pen-text`, `vector-mask`): the reader throws `PSDError.unsupportedDepth` ("Only 8-bit and 16-bit Photoshop files can be imported") before decoding layers, so their median is ~0 ms (immediate throw) and layer count is 0.

| file                        | outcome | median_ms | layers | with_image | error                                                        |
| --------------------------- | ------- | --------- | ------ | ---------- | ------------------------------------------------------------ |
| 1layer.psd                  | ok      | 0.030     | 1      | 1          |                                                              |
| 2layers.psd                 | ok      | 0.060     | 2      | 2          |                                                              |
| 300dpi.psd                  | failed  | 0.000     | 0      | 0          | PSDError: Only 8-bit and 16-bit Photoshop files can be impor |
| adjustment-mask.psd         | ok      | 0.710     | 2      | 1          |                                                              |
| adjustment_clipping.psd     | ok      | 0.183     | 7      | 2          |                                                              |
| artboard.psd                | ok      | 9.306     | 4      | 3          |                                                              |
| blend-and-clipping.psd      | ok      | 1.857     | 13     | 13         |                                                              |
| brightnesscontrast_rgb.psd  | ok      | 0.281     | 15     | 5          |                                                              |
| clipping-mask.psd           | ok      | 0.498     | 7      | 5          |                                                              |
| curves_rgb.psd              | ok      | 0.258     | 15     | 5          |                                                              |
| exposure_rgb.psd            | ok      | 0.278     | 15     | 5          |                                                              |
| huesaturation_rgb.psd       | ok      | 0.217     | 10     | 5          |                                                              |
| invert_rgb.psd              | ok      | 0.090     | 2      | 1          |                                                              |
| levels_rgb.psd              | ok      | 0.254     | 15     | 5          |                                                              |
| masks.psd                   | ok      | 7.088     | 22     | 19         |                                                              |
| opacity-fill.psd            | ok      | 0.013     | 1      | 1          |                                                              |
| patterns.psd                | ok      | 0.948     | 13     | 13         |                                                              |
| pen-text.psd                | failed  | 0.000     | 0      | 0          | PSDError: Only 8-bit and 16-bit Photoshop files can be impor |
| placedLayer.psd             | ok      | 0.319     | 4      | 4          |                                                              |
| semi-transparent-layers.psd | ok      | 0.077     | 4      | 3          |                                                              |
| smart-object-v8.psd         | ok      | 0.015     | 2      | 2          |                                                              |
| stroke-center.psd           | ok      | 0.045     | 2      | 2          |                                                              |
| text.psd                    | ok      | 0.455     | 2      | 2          |                                                              |
| threshold_rgb.psd           | ok      | 0.200     | 10     | 5          |                                                              |
| transparentbg-gimp.psd      | ok      | 0.012     | 1      | 1          |                                                              |
| vector-mask.psd             | failed  | 0.000     | 0      | 0          | PSDError: Only 8-bit and 16-bit Photoshop files can be impor |

See `results.json` for per-trial times, layer names/kinds, mask/group counts, expected vs decoded dimensions, and SHA-256 verification against `sources.json` (all 26 verified). Environment: {'platform': 'macOS-27.2-arm64-arm-64bit-Mach-O', 'machine': 'arm64', 'swift': 'Apple Swift version 6.4.2 (swiftlang-6.4.2.1.9 clang-2100.4.1.1)'}.

Caveat: `PSDText.render` and live-vector shape rendering are stubbed at the leaf level (see shims above); text/vector _parsing_ inside `PSDReader.read` is real upstream code. Speeds are for these small fixtures (largest 1.26 MB) on this machine and exclude app-level conversion/rendering.
