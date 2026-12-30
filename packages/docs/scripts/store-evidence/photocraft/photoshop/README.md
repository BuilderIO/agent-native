# Opening the Riviera poster in Photoshop

Photoshop 28.1.0 took a median of **43 ms** to open this small PSD and return the selected layer’s name on an Apple M4 Max. The first open took 7.25 seconds. We kept that warm-up in the [raw results](results.json) and calculated the median from the next seven opens in the same running app.

## Repeat the measurement

1. Download the [five-layer poster](../../../../public/store-preview/samples/riviera.psd) and [Photoshop script](measure.jsx) into an empty folder. Keep the names unchanged.
2. Open Photoshop with no documents open. Choose **File → Scripts → Browse** and select the script. It opens the poster eight times, closes it without saving each time and writes a new `trials.tsv` in the folder, replacing any previous results there.
3. Check that all eight rows report five layers and `Spring / Title` as the active layer. Exclude trial zero and sort the remaining seven times. The fourth is the median.

The timer starts immediately before opening the local file and stops after reading the active layer’s name. Disk access can benefit from caching. The timer excludes app startup, counting layers and closing the file. The script does not check when the screen finishes drawing.

The [PhotoCraft run](../README.md) used the same Mac and poster. Its browser received the file from memory in a fresh context each time. Those different starting conditions limit what the timings tell us about relative speed. This poster has five raster layers, so neither run tells us how a large document with live type or smart objects will perform.

[All eight readings](trials.tsv) include the warm-up. ExtendScript’s [high-resolution timer](https://extendscript.docsforadobe.dev/extendscript-tools-features/dollar-object/#hirestimer) reports microseconds since its last read. The first read resets the interval. The next read divided by 1,000 gives elapsed milliseconds. In the JSON, row zero becomes warmupMs and rows one to seven supply the measured times.
