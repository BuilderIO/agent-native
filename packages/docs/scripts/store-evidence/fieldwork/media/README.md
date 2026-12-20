# Can I use the exported file?

December 19, 2026 · Apple M2 Pro, 16 GB · macOS 26.5.2

These are functional observations from standalone builds. The completed workflows ran three times on a shared Mac. Background activity varied. The [timing summary](summary.json) links to each trial. The [output checks](validation.json) cover the exported media. The workflows have different start and finish points, so their times cannot rank the apps. We did not run Final Cut Pro, Premiere Pro, CapCut, After Effects, Audition, Ableton Live or Sibelius.

The following steps describe how to check the same behavior with your own short files. The original project files and rendered media are not included. The accompanying screenshots show editor controls, not exported output.

## FilmCraft 0.21.1

The three video guides refer to the same FilmCraft test. We used a four-second project at 640 × 360 and 24 frames per second. We changed a caption to “Choose mint” and checked that the movement remained visible.

| Build                                                       | MOV                            | H.264 MP4                                                  |
| ----------------------------------------------------------- | ------------------------------ | ---------------------------------------------------------- |
| Stock web release                                           | Exported on all three attempts | Failed before the export job started on all three attempts |
| Local build with WebAssembly video encoder threads disabled | Exported on all three attempts | Exported on all three attempts                             |

The MOV outputs were identical. The second build was a local experiment. This result does not establish whether another installed version has the same fix.

To repeat, put a moving element and a caption in a short clip. Replace the caption, export each format separately and play the result from start to finish. Check that the new text appears over the moving image. Distinguish failure to start an export from a file that fails to play. This exercise does not test importing a project from another editor.

## Titles over video

- **EffectCraft 0.26.0.** Import a video, add a text layer and export the frame at one second to PNG. The exported still showed the title over the video. We did not establish whether the entire sequence would export.
- **HyperFrames CLI 0.10.42.** Render an HTML title with color patches to a four-second MP4 at 24 fps using one worker. Decode the file and count the frames. Four seconds at this rate gives 96 frames. The decoded frame count, patch colors and title pixels passed the checks.

## Placing audio on a timeline

Use an eight-second mono WAV at 48 kHz with a distinctive waveform. Drag it into the project, export a stereo WAV, then align the original and exported waveforms by cross-correlation. Measure the offset from the start of the output and listen for trailing silence.

- **SoundCraft 0.21.0.** All 384,000 input samples aligned at offset 96,256, about 2.005 seconds into the stereo bounce. Correlation establishes that the recording is present. It does not establish a bit-perfect copy. Audacity 4.0.2 stalled at plug-in validation, so we could not run the same task there.
- **openDAW 0.5.2.** We moved the clip one bar and used the download fallback to save a stereo floating-point WAV. The recording aligned at offset 96,000, two seconds into the file, with silence at the end. A bar’s duration depends on the project tempo and meter. We did not verify the Helio 3.18 MIDI workflow.

Those offsets describe the location of the recording inside a file. They are not export times or estimates of audio latency.

## Transposing a score in MuseScore Studio 4.7.8

Import eight measures containing 32 quarter notes. Transpose up a major second, export MusicXML, reopen it in MuseScore and render the engraved score to PNG. Compare the note sequence and pitches against the original. All 32 notes were present and two semitones higher. This is a MuseScore round trip. It does not establish compatibility with Sibelius or preservation of complex page layout.

## Checking the results

To recalculate the medians without opening an editor, copy this folder to a scratch directory. Rename [summary.py.txt](summary.py.txt) to `summary.py` and run `python3 summary.py` there. This overwrites the copied summary. The middle reading of three trials is the median. Times are in milliseconds. The recorded stock MP4 attempts measure how long the error took to appear. They are excluded from export medians.

The drivers below document the original trials. To adapt them, remove the final `.txt` extension in a disposable working copy. Keep the same filenames for linked helpers. These scripts require the corresponding apps and fixtures. The web tests used Node 26.15.1, Playwright Core 1.66.1 and headless Chromium 156.0.8078.4, with `CHROME` set to the browser executable. Archive timestamps use UTC, so an evening trial on December 19 in California can appear as December 20.

- [FilmCraft, EffectCraft and SoundCraft driver](run.mjs.txt). With builds in the adjacent `../runtime/` directory and the appropriate `Palette.mp4`, `Palette-edited.fcproj` or `Tide.wav` beside the driver, the invocation is `node run.mjs BUILD TRIAL`. BUILD is `stock`, `single`, `effectcraft-web-0.26.0` or `soundcraft-web-0.21.0`. TRIAL is 1 through 3. FilmCraft measures the export command through job completion. EffectCraft measures the frame command through the in-app PNG write. SoundCraft measures from clicking export through saving the download.
- [openDAW driver](daw.mjs.txt). Use the build path specified in the driver and place `Tide.wav` beside it. Run `node daw.mjs TRIAL` for trials 1 through 3. The timer stops when Save appears, before the file download. The audio check uses the downloaded file.
- [HyperFrames driver](hyper.py.txt). With the HTML project under `scene/` and HyperFrames under `../runtime/node_modules/`, run `python3 hyper.py`. Each trial includes the time from starting the command until the process exits.
- [MuseScore driver](score.py.txt) and [macOS isolation wrapper](isolate.sh.txt). With the app under `../runtime/musescore/`, run `python3 score.py`. It creates the MusicXML input, then times transposition and engraving as separate application invocations.
- [Output checks](validate.py.txt) and [video verification](verify.py.txt) require the source WAV, score, rendered outputs and FFmpeg with ffprobe. Run `python3 validate.py` in a scratch copy containing those outputs to write a fresh validation file. The image checks expect the original colors and title positions. Adjust them for a different scene.

### What changed in the WAV?

We decoded the individual stereo channels with FFmpeg. Each app produced three identical files. Left and right matched in both exports. Both contained the full eight seconds of audio.

| App        | Placement of the source | Extra silence after the clip | Level relative to source |
| ---------- | ----------------------- | ---------------------------- | ------------------------ |
| openDAW    | 96,000 frames           | 11,744 frames (245 ms)       | −0.001 dB                |
| SoundCraft | 96,256 frames           | 0 frames                     | −3.0 dB                  |

These are properties of these mixes. We did not isolate the effects of pan settings, gain defaults or clip placement. We aligned the first nonzero sample with the source, allowing for its own 38 silent frames. We estimated a constant gain across 384,000 samples. The largest absolute residual after scaling was below 0.0000001 in each export on a scale where full amplitude is 1.

Recreate the source with the command below. After the three exports per app described above, run this check on a little-endian machine with Python 3 and FFmpeg.

```sh
ffmpeg -f lavfi -i 'aevalsrc=0.3*sin(440*PI*t)*sin(2*PI*t)^2+0.17*sin(660*PI*t)*sin(3*PI*t)^2:s=48000:d=8' Tide.wav
```

```python
from array import array
from math import log10
from pathlib import Path
from subprocess import check_output

def samples(path):
    return array("f", check_output(["ffmpeg", "-v", "error", "-xerror",
                                    "-i", str(path), "-f", "f32le", "-"]))

def first(signal):
    return next(i for i, sample in enumerate(signal) if sample)

source = samples("Tide.wav")
assert len(source) == 384000
for app in ("daw", "soundcraft-web-0.21.0"):
    paths = [Path(f"{app}-{i}.wav") for i in (1, 2, 3)]
    assert len({p.read_bytes() for p in paths}) == 1
    stereo = samples(paths[0])
    left = stereo[::2]
    assert left == stereo[1::2]
    start = first(left) - first(source)
    end = start + len(source)
    clip = left[start:end]
    assert len(clip) == len(source) and not any(left[end:])
    gain = sum(a*b for a,b in zip(source, clip)) / sum(a*a for a in source)
    print(app, start, len(left)-end, 20*log10(gain),
          max(abs(b-gain*a) for a,b in zip(source, clip)))
```

## Centered 24-bit WAV exports

[Paired timings](pcm24.csv) · December 20, 2026 · M2 Pro, 16 GiB, macOS 26.5.2, headless Chromium 156.0.8078.4, Playwright 1.66.1

Each pair used openDAW Studio 0.5.2 (od) and SoundCraft web 0.21.0 (sc) in fresh offline
contexts. At 120 BPM in 4/4, import the same four-second mono PCM16 clip (48 kHz,
192,000 frames, initial impulse of 0.75 and 997 Hz tone). Use the default fader and
center pan. Start at bar one or move one bar later. Bounce the full session from zero
to stereo 48 kHz PCM24. Choose 24 Bit in openDAW and leave normalization and dither
off in SoundCraft. Exclude one warmup per editor in each series. Alternate which app runs first.

Start at Export or Bounce and stop when the WAV finishes saving locally. This includes
openDAW’s extra Save click. Setup, import, screenshots and validation are outside that timer.
The import columns record time to a matching waveform screenshot. Unequal screenshot
intervals make those timings unsuitable for ranking.

SoundCraft finished sooner in all eight immediate-start pairs and openDAW in all six
delayed pairs. Start position, session and rendered length vary together.
All 28 exports placed the peak at frame 0 or 96,000 with identical left and right channels.
Removing the first 96,000 silent frames from the delayed export reproduced each editor’s
immediate-start samples. SoundCraft’s center level was about 3 dB lower.
openDAW added 7,264 silent frames at the end (151 ms). These checks cover a short
synthetic project. We did not time Ableton Live or Audition in this experiment.

## Undo and redo on a title clip

We loaded the [CapCut web editor](https://www.capcut.com/editor) and FilmCraft web 0.21.1. In each we created a three-second white title reading “New Text” over black, starting at zero on a 16:9 canvas. Fonts, preview sizes and frame rates differed. We deleted the selected title before timing. In CapCut we used Command-Z then Shift-Command-Z. In FilmCraft we used Control-Z then Control-Shift-Z. We checked a 316 × 84 region of the timeline for the restored clip and its removal. These checks do not establish when the preview finished rendering.

We kept rounds 1, 2, 3, 5, 6 and 7. Round 4 had four swap-ins and a browser file page-in. Five retained rounds would have failed the earlier whole-disk rule. CapCut made 95 blocked requests during retained observations and an error message remained visible. All FilmCraft actions and all CapCut redos matched on the first screenshot. Treat small differences as inconclusive.

December 20, 2026 · Shared M5 Pro · Playwright 1.63.0 · Headless Chromium 153.0.8010.12 at 1,300 × 840. After two warmup cycles per app, we timed input dispatch through receipt of the first full screenshot whose target area matched the reference. Decoding, hash comparison and a second check 220 ms later were outside the timer. We retained screenshot hashes for the measured actions. Each app went first three times in the six accepted rounds.

After all initial notebook rounds failed the whole-disk check (a difference of at least 0.50 MB in total disk transfers between apps on either action), we changed the disk check for the new notebook and video runs. We measured browser disk transfers and file page-ins alongside system swap activity. All three stayed flat in accepted rounds. Other processes still used the disk. The shared host had 33 other headless processes. We did not retain the public editor’s script build identifiers.

| App       | Task                  | Milliseconds in accepted order                    |
| --------- | --------------------- | ------------------------------------------------- |
| CapCut    | Undo deleting a title | 101.581, 92.054, 90.036, 109.406, 108.072, 54.117 |
| CapCut    | Redo deleting a title | 47.227, 39.325, 39.722, 47.558, 47.436, 38.771    |
| FilmCraft | Undo deleting a title | 48.418, 44.351, 44.482, 46.161, 47.604, 46.201    |
| FilmCraft | Redo deleting a title | 81.597, 59.314, 46.435, 43.182, 48.834, 46.064    |
