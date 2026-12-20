# Reading mail, searching a calendar and exporting captions

December 19, 2026 Pacific time · Apple M4 Max · macOS 27.2 · Chromium 159.0.8154.6 · Playwright 1.65.1 · Node 26.13.0

Mail, Calendar and Clips ran as individual interface components with synthetic inputs. The full MailCraft web release ran with its offline sample inbox. These tests do not measure live accounts, network delivery, startup, transcription or the desktop app. The competitor products were not timed.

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
