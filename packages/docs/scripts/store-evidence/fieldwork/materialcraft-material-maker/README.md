# MaterialCraft and Material Maker speed test

December 26, 2026. We timed Material Maker 1.8 (native Linux build using Vulkan on an NVIDIA L4 GPU) and MaterialCraft web 0.5.0 (served locally in Chrome for Testing 159.0.8154.112 with hardware OpenGL via `--use-angle=gl` on the same NVIDIA L4) on the same Ubuntu 24.04 Linux machine (16 virtual CPUs, 64 GB of memory, NVIDIA L4 GPU). We haven’t timed Substance 3D Designer because we don’t have a second signed-in copy.

Both apps ran the same self-made graph built from two 4096x4096 8-bit PNG bitmaps (`a-color.png`, `a-grain.png`) through Levels/Tones and a Multiply blend to produce three 4096x4096 maps: `BaseColour = Levels(a-color, 0.1..0.9) * Levels(a-grain, 0.3..1.0)`, `Height = Levels(a-grain, 0.2..0.8)`, and `Roughness = Levels(a-grain, 0.9..0.4)`.

- **Open a 4096-pixel material graph (512 px preview):** from confirming the project file in the Open dialog until the 512x512 preview finishes drawing and stops changing for 2 seconds in a 50 fps screen recording (quiet span excluded).
- **Change one Levels output bound at 2048 px preview:** starting from the graph already open and settled at 2048x2048 preview, changing the color input’s Red channel `out_max` from `0.90` to `0.00` until the preview settles on the recolored cyan/teal material and stops changing for 2 seconds (quiet span excluded).
- **Export three 4096-pixel maps as 8-bit PNG:** in a fresh session with no prior export, from clicking final Export/Open until the exported file(s) stop changing in size and mtime for 2 seconds (quiet span excluded). MaterialCraft writes one uncompressed ZIP (`heavy-a_outputs.zip`, 34.7 MB) containing three 8-bit Raw PNGs; Material Maker writes three separate 8-bit PNGs (35.1 MB total).

Each app ran all three jobs five times in alternating order (`R1: MC, MM`, `R2: MM, MC`, `R3: MC, MM`, `R4: MM, MC`, `R5: MC, MM`), one app open at a time in a fresh process, and the middle time counts. [All 30 counted times in milliseconds](runs.csv)

| Job                                               | Material Maker | MaterialCraft |
| ------------------------------------------------- | -------------- | ------------- |
| Open a 4096-pixel material graph (512 px preview) | 3.86 seconds   | 6.52 seconds  |
| Change one Levels output bound at 2048 px preview | 0.04 seconds   | 8.70 seconds  |
| Export three 4096-pixel maps as 8-bit PNG         | 25.39 seconds  | 37.77 seconds |

For each job, we divide an app’s median by the fastest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results.

Scores: Material Maker A (100) and MaterialCraft D (18.6). Material Maker was faster on all three jobs. The letters compare these two apps only.

## Details

- **Hardware and compute engines:** Both apps drew on the NVIDIA L4 GPU (verified in `nvidia-smi`; Material Maker via Vulkan 1.4.329 Forward+, MaterialCraft via ANGLE OpenGL 4.5.0 with zero software fallback). MaterialCraft web 0.5.0 computes its node graphs on one CPU thread in WebAssembly (`Engine: CPU (1 threads)`) at 16 bits per channel integer internally, then encodes 8-bit PNG Raw outputs into a ZIP. Material Maker 1.8 computes its node graphs on the GPU via Vulkan compute shaders in 16-bit floating point per channel (`rgba16f`) by default (`render_output_to_texture` with `is_32_bits = false`), then saves three separate 8-bit PNG files.
- **Why five rounds ran:** Our pre-test rule extended from three to five rounds whenever any job spread more than 15% across rounds 1-3. Material Maker’s GPU Levels edit ranged from 35.2 to 55.7 ms (20.5 ms spread, equal to one 50 fps video frame, 58.2%, well under 100 ms). All other five app-job series stayed within 1.9% spread across all five rounds (MC Open 1.88%, MM Open 1.01%, MC Levels 0.47%, MC Export 0.46%, MM Export 1.30%).
- **Stopped attempts:** Two partial Round 3 starts in MaterialCraft were stopped early during an internal hold unrelated to either app’s behavior or results; Round 3 was then restarted cleanly from the beginning for both apps.
- **End checks:** We judged all 30 counted end pictures ourselves before opening any times (all 30 matched the target visual states with zero foreign windows). Every 4096x4096 exported map in all five rounds passed pixel-by-pixel verification against our independent calculation within 1 level of 255 across all 150,994,944 RGB channels (`check.mjs`; unrounded worst error 0.503 levels in MaterialCraft and 1.24 levels in Material Maker due to float-to-8-bit PNG truncation).
- **Sensitivity:** Leaving out any single round gives Material Maker A (100 to 100) and MaterialCraft D (18.6 to 19.0). Shifting either app’s two picture-timed jobs by +/-17 ms or +/-57 ms gives MaterialCraft 16.7 to 21.0 (still D) and Material Maker 100 (A). Every job took at least one app more than 1.0 second, both overall and with any single round omitted.
