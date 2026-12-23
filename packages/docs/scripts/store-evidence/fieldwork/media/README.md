# Can I use the exported file?

December 19, 2026 · Apple M2 Pro, 16 GB · macOS 26.5.2

We ran each completed workflow three times on a shared Mac with varying background activity. The [trial summary](summary.json) links to each run. The [output checks](validation.json) cover the exported media. We did not run Final Cut Pro, Premiere Pro, CapCut, After Effects, Audition, Ableton Live or Sibelius on this M2 Pro.

The following steps describe how to check the same behavior with your own short files. The original project files and rendered media are not included. The accompanying screenshots show editor controls, not exported output.

We timed Final Cut Pro, Kdenlive, FilmCraft and Shotcut separately on another Mac. See [the video editor speed test](video-speed.md).

## FilmCraft 0.21.1

### Browser exports on December 19

We ran this earlier test in a browser on the M2 Pro. We used a four-second project at 640 × 360 and 24 frames per second. We changed a caption to “Choose mint” and checked that the movement remained visible.

The stock web release exported MOV on all three attempts. All three H.264 MP4 attempts failed before the export job started. With WebAssembly video encoder threads disabled in a local build, all three attempts succeeded in each format. All six MOV outputs were identical. This result does not establish whether another installed version has the same fix.

To repeat, put a moving element and a caption in a short clip. Replace the caption, export each format separately and play the result from start to finish. Check that the new text appears over the moving image. Distinguish failure to start an export from a file that fails to play. This exercise does not test importing a project from another editor.

### Captions in FilmCraft for Mac

On December 22, 2026, we saved a caption edit in the [standalone Mac release of FilmCraft 0.21.1](https://github.com/storytold/filmcraft/releases/tag/v0.21.1) on an M4 Max. We quit, reopened the project and selected the caption. The text still read “Choose mint.” and we could edit it. The export preview showed the words even with captions set to None.

1. Import the [four-second silent clip](../../../../public/store-preview/samples/mint-square.mp4). Right-click the thumbnail and choose **New Sequence From Clip**. Import [this single caption](mint-caption.srt). It starts at 0.5 seconds and ends at 3.5 seconds.
2. At two seconds, select the purple caption on C1. In **Properties → Text**, replace “Choose coral.” with “Choose mint.” Click outside the field, save a new project, quit and reopen it.
3. Choose **Export → Media File** and **Entire Source**. Select H.264, match the source size and frame rate, and clear **Export Audio**. Expand **Captions**. Export each option to its own folder so a previous subtitle file can’t appear beside a later movie.
4. Repeat with QuickTime, Motion JPEG at quality 90. **Check both settings again.** Switching formats reset Captions to None and turned Export Audio back on.

| Export Options           | What we found in both MP4 and MOV                                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| None                     | No visible words, embedded subtitles or separate subtitle file.                                                                       |
| Burn Captions Into Video | The corrected words appeared in the picture for 72 frames, frames 12 through 83 counting from zero.                                   |
| Create Sidecar File      | Each movie matched its caption-free counterpart byte for byte. Both SRT files contained the same corrected words and original timing. |

We decoded all six silent movies. Each contained 96 distinct frames at 640 × 360 and 24 frames per second. We checked the text at two seconds and the caption area on every frame. This was one export per setting and format. We didn’t test audio, the packaged Store download or project exchange with another editor.

## Titles over video

- **EffectCraft 0.26.0.** Import a video, add a text layer and export the frame at one second to PNG. The exported still showed the title over the video. We did not establish whether the entire sequence would export.
- **HyperFrames CLI 0.10.42.** Render an HTML title with color patches to a four-second MP4 at 24 fps using one worker. Decode the file and count the frames. Four seconds at this rate gives 96 frames. The decoded frame count, patch colors and title pixels passed the checks.

### HyperFrames Studio on Mac

On December 21, 2026, we installed HyperFrames Studio 0.10.42 from the Store in a fresh profile of Agent-Native Desktop 0.2.1982 on an Apple M2 Pro. Studio displayed a three-layer animation with a title, a track and a moving disc.

1. Open the composition and check that the layers appear in the preview and on the timeline.
2. Choose **Export** in the toolbar. Select MP4, Auto (960 × 540 for this project), 30 fps and Standard quality. Leave GPU encoding off.
3. Check the render history and look for the output file. Repeat with **Export** in the Renders panel.

Both attempts failed. Studio reported that it couldn’t find Chrome and then couldn’t reach `storage.googleapis.com` to download Chrome Headless Shell 158.0.8127.107. Both render records showed a failed job. Neither attempt produced an MP4 to play or inspect.

Chrome was already installed on the Mac. [Studio checks for a browser before rendering](https://github.com/heygen-com/hyperframes/blob/929059f380980ee733dcf44edc1784ac25eabab1/packages/cli/src/server/studioServer.ts#L761-L766). It [requests a managed browser](https://github.com/heygen-com/hyperframes/blob/929059f380980ee733dcf44edc1784ac25eabab1/packages/cli/src/browser/preflight.ts#L417-L422). In that mode, HyperFrames [skips automatic fallback to system Chrome](https://github.com/heygen-com/hyperframes/blob/929059f380980ee733dcf44edc1784ac25eabab1/packages/cli/src/browser/manager.ts#L606-L637). The [download error](https://github.com/heygen-com/hyperframes/blob/929059f380980ee733dcf44edc1784ac25eabab1/packages/cli/src/browser/manager.ts#L719-L739) suggested setting a browser path, but we found no such control in the Store editor.

The [command-line test](hyper.py.txt) supplied the browser path explicitly. All three runs exited successfully and [all three movies passed the frame checks](validation.json). The export failure above applies to the fresh Store installation on this Mac. We didn’t compare rendering speeds.

## Placing audio on a timeline

Use an eight-second mono WAV at 48 kHz with a distinctive waveform. Drag it into the project, export a stereo WAV, then align the original and exported waveforms by cross-correlation. Measure the offset from the start of the output and listen for trailing silence.

- **SoundCraft 0.21.0.** All 384,000 input samples aligned at offset 96,256, about 2.005 seconds into the stereo bounce. Correlation establishes that the recording is present. It does not establish a bit-perfect copy. Audacity 4.0.2 stalled at plug-in validation, so we could not run the same task there.
- **openDAW Studio 0.5.2 (web).** We moved the clip one bar and used the download fallback to save a stereo floating-point WAV. The recording aligned at offset 96,000, two seconds into the file, with silence at the end. A bar’s duration depends on the project tempo and meter.

Both offsets describe the position of the recording inside the file.

## Transposing a score in MuseScore Studio 4.7.8

Import eight measures containing 32 quarter notes. Transpose up a major second, export MusicXML, reopen it in MuseScore and render the engraved score to PNG. Compare the note sequence and pitches against the original. All 32 notes were present and two semitones higher. This is a MuseScore round trip. It does not establish compatibility with Sibelius or preservation of complex page layout.

## Checking the results

To rebuild the summary, copy this folder to a scratch directory. Rename [summary.py.txt](summary.py.txt) to `summary.py` and run `python3 summary.py` there. This overwrites the copied summary. FilmCraft, EffectCraft and SoundCraft web entries link to the trial records and output checks. Only openDAW Studio, HyperFrames CLI and MuseScore Studio report medians in milliseconds. Each median is the middle of three readings. The workflows have different start and finish points.

The drivers below reproduce the workflow steps. To adapt them, remove the final `.txt` extension in a disposable working copy. Keep the same filenames for linked helpers. These scripts require the corresponding apps and fixtures. The web tests used Node 26.15.1, Playwright Core 1.66.1 and headless Chromium 156.0.8078.4, with `CHROME` set to the browser executable. Archive timestamps use UTC, so an evening trial on December 19 in California can appear as December 20.

- [FilmCraft, EffectCraft and SoundCraft driver](run.mjs.txt). With builds in the adjacent `../runtime/` directory and the appropriate `Palette.mp4`, `Palette-edited.fcproj` or `Tide.wav` beside the driver, the invocation is `node run.mjs BUILD TRIAL`. BUILD is `stock`, `single`, `effectcraft-web-0.26.0` or `soundcraft-web-0.21.0`. TRIAL is 1 through 3. For FilmCraft, check each format separately. For EffectCraft, `export.time` is the position of the frame in the video. For SoundCraft, see the WAV checks in [validation.json](validation.json).
- [openDAW Studio web driver](daw.mjs.txt). Use the build path specified in the driver and place `Tide.wav` beside it. Run `node daw.mjs TRIAL` for trials 1 through 3. The timer stops when Save appears, before the file download. The audio check uses the downloaded file.
- [HyperFrames driver](hyper.py.txt). Set `CHROME` to the full path of the browser executable. With the HTML project under `scene/` and HyperFrames under `../runtime/node_modules/`, run `python3 hyper.py`. Each trial includes the time from starting the command until the process exits.
- [MuseScore driver](score.py.txt) and [macOS isolation wrapper](isolate.sh.txt). With the app under `../runtime/musescore/`, run `python3 score.py`. It creates the MusicXML input, then times transposition and engraving as separate application invocations.
- [Output checks](validate.py.txt) and [video verification](verify.py.txt) require the source WAV, score, rendered outputs and FFmpeg with ffprobe. Run `python3 validate.py` in a scratch copy containing those outputs to write a fresh validation file. The image checks expect the original colors and title positions. Adjust them for a different scene.

### What changed in the WAV?

For changes to individual notes, see [the MIDI checks in openDAW and Helio](#editing-a-midi-note-in-opendaw-and-helio).

We decoded the individual stereo channels with FFmpeg. Each app produced three identical files. Left and right matched in both exports. Both contained the full eight seconds of audio.

- **openDAW Studio.** The recording started at frame 96,000. The file included 11,744 frames (245 ms) of trailing silence. The level was −0.001 dB relative to the source.
- **SoundCraft.** The recording started at frame 96,256. The file had zero frames of trailing silence. The level was −3.0 dB relative to the source.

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

December 20, 2026 · M2 Pro, 16 GiB, macOS 26.5.2, headless Chromium 156.0.8078.4, Playwright 1.66.1

Each pair used openDAW Studio 0.5.2 (od) and SoundCraft web 0.21.0 (sc) in fresh offline
contexts. At 120 BPM in 4/4, import the same four-second mono PCM16 clip (48 kHz,
192,000 frames, initial impulse of 0.75 and 997 Hz tone). Use the default fader and
center pan. Start at bar one or move one bar later. Bounce the full session from zero
to stereo 48 kHz PCM24. Choose 24 Bit in openDAW and leave normalization and dither
off in SoundCraft. Exclude one warmup per editor in each series. Alternate which app runs first.

We checked eight immediate-start pairs and six delayed pairs.
All 28 exports placed the peak at frame 0 or 96,000 with identical left and right channels.
Removing the first 96,000 silent frames from the delayed export reproduced each editor’s
immediate-start samples. SoundCraft’s center level was about 3 dB lower.
openDAW added 7,264 silent frames at the end (151 ms). These checks cover a short
synthetic project.

### Standalone openDAW Studio web observations

The [PCM24 records](pcm24.csv) retain the start position in seconds, center pan and run order. The first editor in each pair was openDAW Studio (od) or SoundCraft (sc). Only openDAW Studio has timing columns. Import ends at the first matching waveform screenshot, so the capture interval affects that reading. The export interval includes the bounce, the Save click and the local WAV download. Setup, import, screenshots and validation fall outside the export interval. These four-second trials are separate from the eight-second WAV trials above, where the mix timer stopped when Save appeared.

## Editing a MIDI note in openDAW and Helio

On December 22, 2026, we opened the same [four-bar MIDI file](harbor-theme.mid) in [openDAW Studio 0.5.2](https://github.com/andremichelle/openDAW/tree/8984bf5adf302d12e2da3a00200fc24e086d946e) and [Helio 3.18 for Mac](https://github.com/helio-fm/helio-sequencer) on an M4 Max Mac. We checked the saved notes without timing the edits or playing audio. We didn’t run Ableton Live.

The file has one note per beat in 4/4 at 120 BPM. Each note lasts three quarters of a beat and has velocity 96. Find the highest note at bar three, beat three. Both apps identify it as MIDI key 72, but openDAW calls it C4 and Helio calls it C5.

### How to repeat the edits

- **openDAW.** Create a Nano instrument, right-click its track header and choose Import MIDI File. Double-click the note region and set the lower editor’s Snap control to 1/8. To export at each step, right-click the region in the upper timeline and choose Export to Midi-File.
- **Helio.** Choose Open a project and select the MIDI file. Keep the initial zoom. Export with Command-E. Click the note again after each export. The highlight could remain after the piano roll lost keyboard focus.

Export once before editing. Select the highest note and press Up once. Export, reselect the raised note and press Right once. Export again. In openDAW, save the local project and reopen it from Projects in a new tab in the same browser session. In Helio, quit and relaunch the app to restore the project. Export a fourth time in each editor.

### What the files contained

The source used 480 ticks per quarter note. The two editors used different resolutions. The table gives the start and end ticks for note 11 in each export.

| Step            | MIDI key | openDAW at 96 ticks per beat | Helio at 960 ticks per beat |
| --------------- | -------: | ---------------------------: | --------------------------: |
| Before editing  |       72 |                    960–1,032 |                9,600–10,320 |
| After Up        |       73 |                    960–1,032 |                9,600–10,320 |
| After Right     |       73 |                  1,008–1,080 |               10,080–10,800 |
| After reopening |       73 |                  1,008–1,080 |               10,080–10,800 |

After accounting for resolution, all 16 pitches, start points, end points and channels agreed across editors at each step. Within each editor, the final two exports matched byte for byte. We decoded all four openDAW files again and compared the notes with the recorded Helio results.

- **Velocity.** openDAW kept every velocity at 96. Helio lowered all 16 to 95 on the first export and kept them there.
- **Song settings.** The openDAW region files contained only note events. They omitted the source tempo and time signature. Set those in the destination project before checking alignment. We didn’t reimport these files into another editor.

We built the unmodified Studio source locally and ran it in headless Chromium 159.0.8154.6 with external requests blocked. With local file system access disabled in Chromium, Studio used its own file input and download fallback. We didn’t verify the native file picker. See also [the separate WAV export checks](#what-changed-in-the-wav).

## Undo and redo on a title clip

We loaded the [CapCut web editor](https://www.capcut.com/editor) and FilmCraft web 0.21.1. In each we created a three-second white title reading “New Text” over black, starting at zero on a 16:9 canvas. Fonts, preview sizes and frame rates differed. We deleted the selected title. In CapCut we used Command-Z then Shift-Command-Z. In FilmCraft we used Control-Z then Control-Shift-Z. We checked a 316 × 84 region of the timeline for the restored clip and its removal. We did not verify the rendered preview.

We kept rounds 1, 2, 3, 5, 6 and 7. Round 4 had four swap-ins and a browser file page-in. Five retained rounds would have failed the earlier whole-disk rule. CapCut made 95 blocked requests during retained observations and an error message remained visible. In all six retained rounds, both editors restored the title on undo and removed it again on redo.

December 20, 2026 · Shared M5 Pro · Playwright 1.63.0 · Headless Chromium 153.0.8010.12 at 1,300 × 840. After two warmup cycles per app, we compared the target area in each full screenshot with the reference and checked again 220 ms later. We retained screenshot hashes for the actions. Each app went first three times in the six accepted rounds.

After all initial notebook rounds failed the whole-disk check (a difference of at least 0.50 MB in total disk transfers between apps on either action), we changed the disk check for the new notebook and video runs. We measured browser disk transfers and file page-ins alongside system swap activity. All three stayed flat in accepted rounds. Other processes still used the disk. The shared host had 33 other headless processes. We did not retain the public editor’s script build identifiers.
