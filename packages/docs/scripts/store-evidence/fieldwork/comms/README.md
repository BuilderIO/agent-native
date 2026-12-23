# Reading mail, searching a calendar and exporting captions

These checks show what happened with sample data. The Mail, Calendar and Clips checks used individual components. MailCraft used an offline web demo. A component, a public embed and a desktop app can behave differently, so we draw no speed comparisons from these results.

The Mail and Calendar checks from December 19 and 20 covered older versions of those apps. The comparison guides no longer use them. For a check of the open-source Clips template with synthetic input, see [importing captions](caption-import.md).

## Repeat the checks

On December 19, 2026 Pacific time, we used an Apple M4 Max running macOS 27.2, Chromium 159.0.8154.6, Playwright 1.65.1 and Node 26.13.0. We disabled external requests and service workers. Each task ran five times in fresh browser contexts, then five times in a second batch. The first batch included concurrent work. The second ran sequentially. A dependency change altered the Clips build digest between batches.

The [40 records](results.json) preserve the UTC timestamps, build digests and outcomes. We replaced the synthetic email addresses with the match result. The original component hosts were private, so the steps below describe how to check the same behavior in another build.

1. **Mail header.** Open a plain-text invitation with distinct sender and recipient addresses. Expand the header and compare both addresses with the input. Both matched in every check.
2. **Calendar search.** Add a November 4 design review at 9:30 a.m. and an unrelated planning call. Search for “design”. The URL contained `q=design` and only the review appeared. A separate attempt to open its details timed out in the isolated search view, which lacked a live event stream.
3. **Clips export.** Supply the five timed segments in [atlas.srt](atlas.srt) to the transcript component. Download the SRT and compare the file with the input. All ten downloads matched byte for byte, including the cue numbers, words and timestamps.
4. **[MailCraft 0.17.1](https://github.com/UCSLabs/mailcraft/releases/download/v0.17.1/mailcraft-web-0.17.1.zip).** Open the offline demo at 1280 × 800 with the clock set to December 20, 2026 at 01:15 UTC. Select the Q4 roadmap message. Compare a 560 × 315 reading-pane crop at (675, 135) with the selected reference, excluding the timestamp. Count pixels where the red channel differs by more than 24. The starting view differed by over 1,000 pixels. All ten selected views were within the 200-pixel limit.

Run the following command in this directory to check the saved outputs and caption digest with Python 3.

```sh
python3 verify.py.txt
```

## December 20 component checks

On December 20, 2026 we repeated the invitation and search checks offline on the M4 Max in headless Chromium 159.0.8154.6. After a practice run, we opened each component in six fresh contexts. The reader revealed both addresses and the search showed only the design review. We also opened event details from a separate week view with a sample calendar.

## MailCraft sample inbox on December 20

On an M5 Pro in Chromium 159.0.8154.6, we opened “Welcome to the Atlas project” in the MailCraft 0.17.1 web demo. We verified the subject and full body, then checked that the complete subject query returned one match among 13 messages. Both checks passed six times. The screenshots show the earlier Q4 roadmap example. We could not verify these tasks in Outlook for Mac.

## Local and streamed playback on December 20

In Chromium 159.0.8154.6 on the M4 Max, we played a [public Loom embed](https://www.loom.com/embed/09b1aa507cb846138847bf8e98b56a71) and a local synthetic file in the [Clips player](https://github.com/BuilderIO/agent-native/blob/68571b1374217b27371af7ba97ee717025f4e636/templates/clips/app/components/player/video-player.tsx). Both H.264 videos were about a minute long and played at 1.2× at 1280 × 720. We checked that two frames advanced after pressing Play and that seeking to 30 seconds produced a frame within 1.5 seconds of the target.

## Streaming the same video

We then streamed the same 60.117-second MP4 in both players. With the first second buffered, we checked for two advancing frames and selected 30 seconds on the timeline. After seeking, the frames landed within 0.06 seconds of that point in the video. Screenshots confirmed that the picture changed. This checks playback position only. We did not test the desktop recorders.

## Holiday calendar navigation

On December 20, 2026 we opened the [public Google Calendar holiday embed](https://calendar.google.com/calendar/embed?src=en.usa%23holiday%40group.v.calendar.google.com&ctz=America%2FLos_Angeles&hl=en&mode=MONTH&dates=20261101%2F20261201) (build `boq_calendar-web-embed_20261215.07_p0`) and supplied the same nine U.S. holidays to a local Calendar month view. Both used Pacific time in headless Chromium 159.0.8154.6 on the M4 Max.

Start in November 2026. Go to December and check for four holidays. Return to November and check for five. A holiday was missing on the first practice return and on one later attempt. Open Thanksgiving Day, verify the date of November 26 and its public holiday label, then close the details and confirm November remains visible. The public calendar could sync over the network. The local view used fixed data. Neither exercise checked availability on a connected account.

## Shared drafts in Agent-Native Mail on December 22

On December 22, 2026 we tried sharing a draft reply from Agent-Native Mail on the web. The link also showed the earlier messages and an email address. Agent-Native Mail's share box said anyone with the link could read future messages. We didn't send a later message to check it.

## December 23, 2026 · Agent-Native Calendar bookings

We made our own bookings on the web with one test account and invited no guests. In two runs, deleting the event as the host freed the time again. We could then delete each new booking link. The guest’s page said the link no longer worked. It didn’t say the booking was canceled. In one run the page still showed the booking after about 30 seconds and stopped showing it within a minute.

Two inactive links from December 22 still asked us to cancel their bookings before deleting the links. We left both inactive.
