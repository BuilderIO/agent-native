# Manus and OpenClaw desktop controls, December 27, 2026

We used Manus 2.1.15 and OpenClaw 2026.12.21 on a MacBook Pro with an M5 Pro chip and macOS 27.2. A script sent 2,000 keystrokes in a burst to type into the empty message box, then another burst to delete the text. Each burst took at most 0.17 seconds to send. We also added up seven switches between the message box and an empty list, Library in Manus and People in OpenClaw. We counted until every word was readable. We corrected the times after the test to exclude the end of the fade in Manus. We alternated which app went first. Typing and deleting varied by up to 22%, so we ran five rounds of both.

Manus went first in rounds 1, 3 and 5. OpenClaw went first in rounds 2 and 4. Switching ended after round 3. We sent no messages and connected no model to OpenClaw.

| Job                        | Manus (ms)                   | OpenClaw (ms)                | Actions |
| -------------------------- | ---------------------------- | ---------------------------- | ------- |
| Type 2,000 characters      | 2521, 2382, 2529, 2589, 2520 | 4113, 3723, 4395, 3918, 4020 | 1       |
| Delete 2,000 characters    | 2022, 1971, 2429, 2249, 2073 | 2494, 2216, 2043, 2262, 2373 | 1       |
| Switch screens seven times | 1629, 1603, 1591             | 401, 420, 419                | 7       |

Manus scored 88.71 (B) and OpenClaw 85.56 (B). The seven switches get a combined allowance of 700 ms. Manus came within two points of an A. Leaving out one round at a time gave Manus 88.2 to 88.8 and OpenClaw 84.5 to 87.1. Neither letter changed.

## When the screen became readable

Our first clock ran until the picture stopped changing. That included the whole fade in Manus and gave 2221, 2203 and 2183 ms, or 79.79 (B). After the rounds we set a new finish for both apps. Every word had to be readable, nothing could overlap or be cut off, and the message box had to be visible on screens that have one.

The counted runs saved only the number of pixels that differed from the finished screen. We recorded each app twice more with every frame saved. Two AI readers independently chose the first readable frame without seeing times or grades. We matched that point to the counted runs using the pixel counts. OpenClaw changed in one step, so its times stayed the same.

On the New task screen in Manus, one reader could read the last words, “Explore more”, about 0.40 seconds after the screen started to change. The other picked the sharper frame at about 0.45 seconds. We used the first reading because a slight fade was allowed. The second gave 1762, 1728 and 1733 ms and 86.43 (B). The earliest frame either reader considered reasonable gave 89.49 (B). Manus accepted typing about 0.2 seconds after the click.

## Job selection and repeats

We chose switching after three rounds of typing and deleting, before timing any switches. We dropped another job after timing it because it was a second typing task. Inserting 1,200 characters before a 1,700-character message took Manus 1798, 1704, 1870, 1858 and 1809 ms, and OpenClaw 2941, 3006, 2883, 2710 and 2506 ms. Counting that as a fourth job would give Manus 91.41 (A) and OpenClaw 80.25 (B).

Without a model connected, OpenClaw opened on its settings screen, so we couldn’t compare startup to the message box. Manus converted a paste of 10,000 characters into an attached file.

The range divided by the median for Manus and OpenClaw respectively was 8% and 17% for typing, 22% and 20% for deleting, and 2% and 5% for switching. We captured up to 120 frames per second, ignored up to 120 differing pixels for the blinking cursor and checked the full text after each typing and deleting run.

We repeated round two when another window came forward and its text was on the clipboard. Typing took Manus 4801 ms with the wrong text and OpenClaw 4546 ms. Only OpenClaw ran deletion, in 2243 ms.

We repeated round four twice because CPU use differed by 11.9 and 10.1 percentage points. Manus took 2427 and 2488 ms to type and 2180 and 2046 ms to delete. OpenClaw took 3620 and 3807 ms to type and 2208 and 2140 ms to delete. Neither complete attempt would change a letter. The third attempt ran after round five. Before each counted run CPU use was at most 19.4%, with at most ten percentage points between apps in each round.
