# Manus and OpenClaw desktop controls, December 27, 2026

We used Manus 2.1.15 and OpenClaw 2026.12.21 on a MacBook Pro with an M5 Pro chip and macOS 27.2. A script sent 2,000 keystrokes in a burst to type into the empty message box, then another burst to delete the text. Each burst took at most 0.17 seconds to send. We also added up seven switches between the message box and an empty list, Library in Manus and People in OpenClaw. We counted until each screen had finished appearing, including the fade in Manus. We alternated which app went first. Typing and deleting varied by up to 22%, so we ran five rounds of both.

Manus went first in rounds 1, 3 and 5. OpenClaw went first in rounds 2 and 4. Switching ended after round 3. We sent no messages and connected no model to OpenClaw.

| Job                        | Manus (ms)                   | OpenClaw (ms)                | Actions |
| -------------------------- | ---------------------------- | ---------------------------- | ------- |
| Type 2,000 characters      | 2521, 2382, 2529, 2589, 2520 | 4113, 3723, 4395, 3918, 4020 | 1       |
| Delete 2,000 characters    | 2022, 1971, 2429, 2249, 2073 | 2494, 2216, 2043, 2262, 2373 | 1       |
| Switch screens seven times | 2221, 2203, 2183             | 401, 420, 419                | 7       |

Manus scored 79.79 (B) and OpenClaw 85.56 (B). The seven switches get a combined allowance of 700 ms.

## Where the switch clock stops

Our timing rule stops the clock when new content has finished appearing. Manus fades in the heading, cards and labels on its New task screen, so that fade counts. A second reader measured the counted rounds again on December 30 and got the same six times. OpenClaw's screens and Manus's Library screen change in one step.

The counted runs saved only the number of pixels that differed from the finished screen, so the times use that count: pixels differing by more than 24 of 255, ignoring up to 120. We recorded each app twice more with every frame saved to see what was still changing.

An earlier version of this page stopped the clock at the first readable frame and gave Manus 1629, 1603 and 1591 ms, or 88.71.

## Job selection and repeats

We chose switching after three rounds of typing and deleting, before timing any switches. We dropped another job after timing it because it was a second typing task. Inserting 1,200 characters before a 1,700-character message took Manus 1798, 1704, 1870, 1858 and 1809 ms, and OpenClaw 2941, 3006, 2883, 2710 and 2506 ms. Counting that as a fourth job would give Manus 84.42 (B) and OpenClaw 80.25 (B).

Without a model connected, OpenClaw opened on its settings screen, so we couldn’t compare startup to the message box. Manus converted a paste of 10,000 characters into an attached file.

The range divided by the median for Manus and OpenClaw respectively was 8% and 17% for typing, 22% and 20% for deleting, and 2% and 5% for switching. We captured up to 120 frames per second, ignored up to 120 differing pixels for the blinking cursor and checked the full text after each typing and deleting run.

We repeated round two when another window came forward and its text was on the clipboard. Typing took Manus 4801 ms with the wrong text and OpenClaw 4546 ms. Only OpenClaw ran deletion, in 2243 ms.

We repeated round four twice because CPU use differed by 11.9 and 10.1 percentage points. Manus took 2427 and 2488 ms to type and 2180 and 2046 ms to delete. OpenClaw took 3620 and 3807 ms to type and 2208 and 2140 ms to delete. Neither complete attempt would change a letter. The third attempt ran after round five. Before each counted run CPU use was at most 19.4%, with at most ten percentage points between apps in each round.
