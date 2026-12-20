# Reading mail, searching a calendar and exporting captions

December 19, 2026 Pacific time · Apple M4 Max · macOS 27.2 · Chromium 159.0.8154.6 · Playwright 1.65.1 · Node 26.13.0

Mail, Calendar and Clips ran as individual interface components with synthetic inputs. The full MailCraft web release ran with its offline sample inbox. These tests do not measure live accounts, network delivery, startup, transcription or the desktop app. The December 19 tests covered the alternatives only. The separate December 20 playback test below also includes Loom.

[Results](results.json) include UTC timestamps, entry build digests, task outcomes and durations where usable. We replaced the two synthetic addresses with their match result. Each task ran five times in fresh browser contexts, then five times in a second batch. The charts use only the second batch, which ran the products sequentially. Background load on the shared Mac varied throughout. The initial batch included concurrent work. Clips had a different entry digest after a dependency change, so the two batches stay separate.

| Task                   | First median | Repeat median | What we checked                                           |
| ---------------------- | -----------: | ------------: | --------------------------------------------------------- |
| Mail header            |      73.2 ms |       71.7 ms | Both synthetic addresses appeared.                        |
| Calendar search        |     339.0 ms |      334.5 ms | The review appeared without the unrelated call.           |
| Clips transcript       |      33.0 ms |       28.0 ms | [All five cues](atlas.srt) retained their text and times. |
| MailCraft reading pane |     Withheld |      Withheld | The selected message appeared in all ten attempts.        |

## Repeat the checks

The original component hosts are private. The steps below describe the inputs and acceptance checks for an equivalent test. They do not reproduce those builds exactly. The local runs used a monotonic clock, disabled external requests and service workers, and excluded initial setup from timing. Browser automation and observation overhead are included.

1. **Mail.** Open a synthetic plain-text invitation with unique sender and recipient addresses in the local reader. Start with details hidden. Measure from the expand click through the appearance of both addresses and two animation frames. Compare each address with the input. The Gmail and Superhuman guides share this test.
2. **Calendar.** Seed a November 4 design review at 9:30 a.m. and a separate planning call. Click Search and fill “design”. Stop two frames after the matching result appears. Check the search query in the URL, confirm the handler received it and exclude the unrelated call. A separate attempt to reach the event detail timed out in this isolated setup, which lacked a live event stream. The measured test ends at the result.
3. **Clips.** Load the five timed segments in [atlas.srt](atlas.srt) as transcript input. Measure from clicking the SRT button through reading the downloaded file. Check the filename and compare all numbers, words and timestamps. A matching digest confirms that the bytes match the included file.
4. **[MailCraft 0.17.1](https://github.com/UCSLabs/mailcraft/releases/download/v0.17.1/mailcraft-web-0.17.1.zip).** Open the offline demo mailbox with a 1280 × 800 viewport. Use the December 20, 2026 01:15 UTC clock for the sample messages. Select the Q4 roadmap message. Compare a 560 × 315 reading-pane crop at (675, 135) with the selected reference, excluding the timestamp. Count red-channel differences greater than 24. The starting view differed by over 1,000 pixels and the selected view had to be within 200. Both batches passed. The measured intervals included screenshot polling and decoding. The two ranges did not overlap, so we withheld the durations.

To check the recorded samples locally with Python 3, run the following command in this directory.

```sh
python3 verify.py.txt
```

## December 20 component checks

On a shared M4 Max, headless Chromium 159.0.8154.6 ran the isolated reader, search and event views offline. Each task had one excluded warmup and six fresh contexts. We timed the click through visibility of the expected UI and two animation frames. Search included entering “design”, verifying the query, showing the design review and checking that the planning call disappeared. Event details used a week view with a sample calendar. A background disk scan overlapped these tests. Timings include automation and exclude full-app launch, network access and live calendar updates.

| Component task              | Recorded times in milliseconds                       |
| --------------------------- | ---------------------------------------------------- |
| Expand invitation addresses | 61.921, 62.438, 51.468, 66.116, 62.201, 61.281       |
| Search calendar             | 351.610, 341.890, 348.021, 350.191, 350.744, 344.293 |
| Open event details          | 108.107, 88.642, 87.028, 87.860, 106.658, 73.122     |

## MailCraft sample inbox on December 20

The M5 Pro test used a warm 13-message sample inbox in MailCraft web 0.17.1, Chromium 159.0.8154.6, under shared load. We captured the rendered pixels and checked the subject and full body of “Welcome to the Atlas project” or the complete search query and one matching result. Pixel readback is part of each time.

- Pointer down to the complete message took 14.8, 19.2, 17.6, 12.1, 12.5 and 13 ms.
- First keystroke to the matching search result took 155, 148, 143.7, 148.9, 150.9 and 148.9 ms.

The earlier M4 batches used a different message and screenshot polling. They remain excluded. The Outlook demonstration was a video, so we could not time those actions in Outlook.

## Local and streamed playback on December 20

On a shared M4 Max, Chromium 159.0.8154.6 played a [public Loom embed](https://www.loom.com/embed/09b1aa507cb846138847bf8e98b56a71) and a synthetic file through the Agent-Native Clips video player at revision `68571b13742`. Both H.264 clips ran at 1.2×, lasted about a minute and measured 1280 × 720 at 2.16 Mbps. Loom streamed from the internet. Clips read from a local server. These observations cannot separate player speed from network effects.

We excluded a warmup pair, then alternated six pairs. From clicking Play, we waited for two advancing video frames past 50 ms of media time. During the first ten seconds, we clicked the timeline at 30 seconds and checked that seeking ended and a frame within 1.5 seconds of the target appeared. Screenshots confirmed frame changes outside the timer.

| Playback task in milliseconds |      1 |      2 |      3 |      4 |      5 |      6 |
| ----------------------------- | -----: | -----: | -----: | -----: | -----: | -----: |
| Loom start                    | 233.61 | 238.50 | 315.62 | 365.78 | 469.65 | 231.10 |
| Local Clips start             | 251.43 | 237.23 | 219.13 | 255.27 | 214.12 | 213.61 |
| Loom seek                     | 185.74 | 222.01 | 157.11 | 237.87 | 222.80 | 222.21 |
| Local Clips seek              |  58.72 |  61.43 |  52.94 |  59.69 | 145.85 |  60.60 |

## Streaming the same video

On December 20, 2026, we played the [public Loom demo](https://www.loom.com/embed/09b1aa507cb846138847bf8e98b56a71) in its original embed and the [Clips player](https://github.com/BuilderIO/agent-native/blob/68571b1374217b27371af7ba97ee717025f4e636/templates/clips/app/components/player/video-player.tsx). Both streamed the same 60.117-second, 1280 × 720 MP4 at 1.2× in Chromium 159.0.8154.6 on a shared M4 Max. The earlier local playback test above is excluded from the comparison.

We clicked Play with the first second buffered and waited for two advancing frames. During playback we clicked at 30 seconds and waited for seeking to finish and a frame within 1.5 seconds of the target. All measured frames landed within 0.06 seconds. Both players needed one network request starting at byte 8,388,608. Screenshots outside the timers confirmed the picture changed.

After warmup, we alternated the starting player and excluded attempts five and seven for swap-ins during playback. Their replacements kept the same order. The six remaining pairs had no swap activity during either timed action. Network response times can still vary.

| Player and action in milliseconds       |      1 |      2 |      3 |      4 |      5 |      6 |
| --------------------------------------- | -----: | -----: | -----: | -----: | -----: | -----: |
| Loom · Start playback                   | 257.18 |  218.3 | 212.29 | 229.34 | 230.82 | 257.75 |
| Loom · Seek to 30 seconds               | 236.24 |  173.9 | 192.21 | 192.24 | 159.31 | 158.87 |
| Agent-Native Clips · Start playback     | 213.51 | 229.34 | 229.62 | 211.83 | 230.68 | 212.42 |
| Agent-Native Clips · Seek to 30 seconds | 309.07 | 223.13 | 224.61 |  198.4 | 191.28 | 190.16 |

## Holiday calendar navigation

On December 20, 2026 we compared the [public Google Calendar holiday embed](https://calendar.google.com/calendar/embed?src=en.usa%23holiday%40group.v.calendar.google.com&ctz=America%2FLos_Angeles&hl=en&mode=MONTH&dates=20261101%2F20261201) (build `boq_calendar-web-embed_20261215.07_p0`) with Agent-Native Calendar’s interactive month view. We supplied the latter with the same nine U.S. holidays locally. Google’s read-only embed could sync over the network. Both used Pacific time on a shared M4 Max running macOS 27.2 and headless Chromium 159.0.8154.6.

Start in November 2026. Go to December, check four holidays, return and check five. For the second task, click Thanksgiving Day on November 26, verify its name, date and public holiday label, then close it and confirm that the dialog disappeared and November remained visible. Add the two steps of each task, timing each click through the visible result and two animation frames. The close step includes waiting for the control to become clickable and for the dialog to disappear.

| Task                            | App                   | Retained times in milliseconds, in pair order              |
| ------------------------------- | --------------------- | ---------------------------------------------------------- |
| Go to December and back         | Google Calendar       | 588.974, 107.188, 118.823, 108.004, 108.477, 103.742       |
| Go to December and back         | Agent-Native Calendar | 183.859, 171.4, 182.11, 179.091, 173.395, 186.094          |
| Open and close Thanksgiving Day | Google Calendar       | 1133.402, 1125.371, 1129.749, 1123.406, 1131.375, 1129.685 |
| Open and close Thanksgiving Day | Agent-Native Calendar | 193.521, 190.199, 180.424, 192.17, 198.725, 184.265        |

We excluded one warmup pair per task. A holiday was missing on the first return during warmup. We kept six of 11 month pairs and six of nine event pairs, alternating which app went first. Swap-ins or uneven disk activity disqualified five month pairs, including one with a missing holiday. Swap-ins disqualified three event pairs. We retained the 588.974 ms month trip during a Google sync.

Google opened the holiday details sooner (median 64 vs. 96 ms). Closing and confirming dismissal took about 1,066 ms in the embed and 98 ms in Agent-Native Calendar, so the combined task favored Agent-Native Calendar. The test covers these views and excludes live account features such as booking and checking for conflicts.
