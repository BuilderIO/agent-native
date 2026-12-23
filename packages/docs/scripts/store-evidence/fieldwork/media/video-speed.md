# How fast are Final Cut Pro, Kdenlive, FilmCraft and Shotcut?

December 22, 2026 · MacBook Pro, M5 Pro, 18 cores, 48 GB · macOS 27.2 · Mains power

We made the same edit in all four apps, then timed three jobs. Every time below is in seconds. The [raw measurements](video-speed.json) are in milliseconds. We don’t grade speed from this test, because the guide shows only one job that all four apps share, and a grade takes three.

## Results

**Jump to another point in the ten-minute film.** Each round is the median of six jumps. These times aren’t in the guide, because every app finished in well under a second and you’re unlikely to notice the difference.

| App           | Round 1 | Round 2 | Round 3 | Median    |
| ------------- | ------- | ------- | ------- | --------- |
| Final Cut Pro | 0.120   | 0.117   | 0.112   | **0.117** |
| Kdenlive      | 0.172   | 0.169   | 0.174   | **0.172** |
| FilmCraft     | 0.139   | 0.131   | 0.137   | **0.137** |
| Shotcut       | 0.142   | 0.144   | 0.142   | **0.142** |

**Export the first five minutes.**

| App           | Round 1 | Round 2 | Round 3 | Median    |
| ------------- | ------- | ------- | ------- | --------- |
| Final Cut Pro | 42.8    | 44.1    | 40.4    | **42.8**  |
| Kdenlive      | 98.3    | 98.7    | 98.7    | **98.7**  |
| FilmCraft     | 98.8    | 99.8    | 99.9    | **99.8**  |
| Shotcut       | 186.6   | 186.0   | 186.1   | **186.1** |

**Open the ten-minute project from its file.**

| App       | Round 1 | Round 2 | Round 3 | Median    |
| --------- | ------- | ------- | ------- | --------- |
| Kdenlive  | 1.167   | 1.152   | 1.226   | **1.167** |
| FilmCraft | 0.793   | 0.791   | 0.777   | **0.791** |
| Shotcut   | 1.054   | 1.126   | 1.084   | **1.084** |

Final Cut Pro isn’t in the last table. It switched to another project in a library that was already open, and the other three opened a file. The switch took 0.163, 0.171 and 0.154 seconds.

Some jumps took longer than the medians suggest. In every round, the jump to 2:30 took 0.22 to 0.24 seconds in Kdenlive and in Shotcut.

The raw file lists all six jumps in each round, to the nearest millisecond. A round’s median can differ by up to a millisecond from the one you’d work out from them.

## When the clock starts and stops

- **Jump.** Starts when the mouse is pressed on the timeline ruler. Stops at the first frame where the preview shows the right picture with all its detail.
- **Export.** Starts right after the last click or key that begins the export. Stops when the finished file last grew. We checked its size every 0.1 seconds, then waited for three seconds without growth and a file that could be read.
- **Open.** Starts at the Return key in the Open dialog, with the file already chosen. Stops at the first frame with the right picture in all its detail and the timeline filled in, sound waves included. The Final Cut Pro switch starts at the second press of a double click on the project.

We read jumps and opening from recordings of the app’s window at up to 120 frames a second. None of these times show when an app was ready for a click.

## What’s on screen when a project opens

- **FilmCraft** shows the whole ten minutes, with every clip’s picture and the sound wave.
- **Kdenlive** shows about the first 70 seconds, with clip pictures and the sound wave. Its loading box is still fading, and is gone after 1.226, 1.202 and 1.276 seconds.
- **Shotcut** shows about the first 55 seconds and only the top two tracks. Its main video track is below the part you can see. A thin “Opening” strip is still fading.

## The film

Ten minutes at 1920 × 1080 and 25 frames a second. It has ten one-minute 4K clips in H.264, at 19 to 35 Mb/s, with nine one-second dissolves. Every clip has a small lift in contrast and saturation. There’s one small picture in the corner from 2:00 to 3:00, two five-second titles, and music at -6 dB. The exported film is the first five minutes: 7,500 frames, five main clips, four dissolves, the small picture, one title and the music.

We jumped to 1:30, 2:30, 4:56, 5:03, 7:15 and 9:30, one after the other. The apps landed within four frames of each other at five of those points, and within seven frames at 5:03.

Each app used its own dissolve, title and color controls, so the pictures aren’t identical. All four previewed at full quality without smaller copies of the footage.

- Clips 1 to 4: “Aerial imagery of fjords and rivers in Arctic Norway” by anotherview, Wikimedia Commons, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Shortened and edited.
- Clips 5 to 10: Big Buck Bunny, © copyright 2008, Blender Foundation, [www.bigbuckbunny.org](https://www.bigbuckbunny.org), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Shortened and edited.
- Music: “Frost Waltz” by Kevin MacLeod, [incompetech.com](https://incompetech.com), licensed under Creative Commons: By Attribution 4.0, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Versions and export settings

| App           | Version  | Copy we used                           | Export setting                                                                                     | File size         | Measured video |
| ------------- | -------- | -------------------------------------- | -------------------------------------------------------------------------------------------------- | ----------------- | -------------- |
| Final Cut Pro | 13.0.1   | App Store, Creator Studio edition      | Computer, H.264 Single-pass, 1080p                                                                 | 751,405,426 bytes | 19.90 Mb/s     |
| Kdenlive      | 26.12.0  | Its makers’ download for Apple silicon | VideoToolbox H.264, average 20,000 kb/s                                                            | 752,546,038 bytes | 19.94 Mb/s     |
| FilmCraft     | 0.21.1   | Same program as its makers’ download   | Match Source Adaptive High Bitrate, target 20 Mb/s, maximum 30 Mb/s, one pass, hardware encoder on | 718,122,281 bytes | 19.02 Mb/s     |
| Shotcut       | 26.11.15 | Its makers’ download                   | h264_videotoolbox, average 20 Mb/s, dual pass off                                                  | 751,778,732 bytes | 19.92 Mb/s     |

All four exported H.264 in one pass at 1920 × 1080 and 25 frames a second, with stereo AAC sound at 48 kHz and about 128 kb/s. Kdenlive, FilmCraft and Shotcut used the Mac’s hardware encoder. Final Cut Pro has no bit rate setting and doesn’t name its encoder. Before we saw any times, we decided that the measured video had to fall between 19 and 21 Mb/s.

Each app made a file of the same size in all three rounds. We checked every file’s format, frame count, length and sound, looked for black frames, and compared the picture at six places.

## Order and conditions

- **Round 1:** Final Cut Pro, FilmCraft, Kdenlive, Shotcut.
- **Round 2:** FilmCraft, Kdenlive, Shotcut, Final Cut Pro.
- **Round 3:** Kdenlive, Shotcut, Final Cut Pro, FilmCraft.

We quit and started each app again before every round, with the same small unrelated project open. We didn’t restart the Mac or clear its file cache, so these are warm times. Other programs used 7.1% to 8.9% of the processor during jumps, 4.4% to 9.0% during exports and 11.5% to 21.7% during opening, which includes our recorder.

Someone who saw no times checked the 24 jumps in round 2, and all 24 matched. Someone else checked all the opening recordings, in random order and without app names or times, and those matched too. For three Kdenlive recordings, they weren’t sure whether sound waves should count. We count them. Without them, Kdenlive’s median would be 1.142 seconds.

## What we left out

- One warm-up round before the jumps and exports.
- An earlier set of tests, because the apps started from different states, the export bit rates were too far apart and FilmCraft’s music level was wrong.
- Two earlier sets of opening times. In one, Final Cut Pro had probably loaded the project already. In the other, a disk cleaner was running.

We didn’t drop any single round from the sets we kept.

## What to keep in mind

- This is one film on one Mac, with three rounds of each job.
- The apps draw different amounts of the timeline when a project opens. When Final Cut Pro switched projects, it showed all ten minutes, but its side panel was still empty and it later drew the preview once more with smoother edges.
- After a jump, Final Cut Pro draws the same picture once more with smoother edges. We stop the clock at the first right picture with all its detail.
- FilmCraft’s video bit rate and file size were both about 4.4% lower than Final Cut Pro’s. Final Cut Pro’s file also includes a cover picture.
