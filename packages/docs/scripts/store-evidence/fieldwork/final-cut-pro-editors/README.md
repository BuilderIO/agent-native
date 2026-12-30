# Final Cut Pro, Kdenlive, FilmCraft and Shotcut

December 27 and 28, 2026, Pacific time. One sitting on a MacBook Pro (Mac17,8, M5 Pro, 18 cores, 48 GB, macOS 27.2, build 26B123). Versions: Final Cut Pro Creator Studio 13.0.1, Kdenlive 26.12.0, the FilmCraft 0.21.1 Mac app, Shotcut 26.11.15.

Jobs, all with the editor already running:

- Open the ten-minute project A while ten-minute project B is open: from confirming the switch until the full edit is stable, including loading notices. Final Cut Pro needs three actions (confirm library, select event, open timeline), the others one. Operator gaps are excluded.
- Eight ruler jumps in B, paused at zero, to 15, 75, 35, 95, 25, 85, 45 and 65%, with a 597 × 336 point picture. The eight waits are added.
- Export a separate one-minute 1080p25 edit: last confirmation to last file change. All 12 outputs verified: 1,500 frames, ProRes 422 Proxy (yuv422p10le), stereo PCM 24-bit 48 kHz, with title and audio.

Both edits use the same 11 source files. Display times come from screen capture. Order: Final Cut Pro and Kdenlive, reversed, then as first; then FilmCraft and Shotcut the same way. Navigation first, exports separately in the same order.

Three rounds each, median counts. Allowances: 100 ms to open, 800 ms for the eight jumps, 100 ms to export, the same for every editor. Final Cut Pro is close to the C/B line: leaving out one round gives 74.8 to 75.1. Every other letter is unchanged leaving out any one round. Largest spread 9.53% (Shotcut opening); other processes used at most 7.393% of the processor.

Kdenlive crashed twice before practice when a file was opened from macOS; we then used its own Open and left out the saved dock layout on the A copy. Shotcut crashed three times: twice during untimed switches from A back to B (00:12:02 and 00:16:33 PT) and once during a recorded attempt from B to A (00:17:14 PT), which is void. It was redone at 00:17:52 after we stopped scanning the file chooser, and three more untimed switches passed. An earlier first Shotcut opening capture still showed "Opening" and was left out for that reason. Cause unproven in both apps. No counted time includes a crash.

Times in milliseconds (open / eight jumps / export).

Final Cut Pro’s last action to open the timeline is a double-click. Our timer paused 60 ms between its two clicks while the clock was running, in all three rounds. That pause was ours, so we took 60 ms off each Final Cut Pro opening time on December 30. The times as first recorded were 1432.4, 1394.0 and 1398.1 ms. No other counted opening had such a pause.

| App           | Round 1                   | Round 2                   | Round 3                   |
| ------------- | ------------------------- | ------------------------- | ------------------------- |
| Final Cut Pro | 1372.4 / 3297.5 / 5840.0  | 1334.0 / 3323.8 / 5899.0  | 1338.1 / 3364.6 / 5793.5  |
| Kdenlive      | 3955.2 / 2063.1 / 16760.9 | 4061.5 / 2046.8 / 16607.8 | 4003.5 / 2037.6 / 16610.1 |
| FilmCraft     | 691.6 / 1575.3 / 73287.1  | 687.8 / 1589.8 / 74171.0  | 687.4 / 1608.0 / 73576.5  |
| Shotcut       | 5079.2 / 2222.8 / 31984.9 | 5562.9 / 2278.6 / 32341.7 | 5469.3 / 2292.2 / 32673.0 |
