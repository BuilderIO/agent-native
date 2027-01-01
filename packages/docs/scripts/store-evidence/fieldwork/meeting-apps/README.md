# Meeting notes apps speed test, December 31, 2026

Yogurt 0.3.127, Anarlog 2.0.23 and Meetily 0.5.1, installed through Agent-Native on one Apple M2 Mac with 16 GB of memory, macOS 26.6.2 and a 1920 × 1080 display at 60 Hz. Each app held the same eight made-up meetings. We ran three rounds per app, then reinstalled the apps in reverse order for two more rounds each, five rounds in all. [All 45 counted times in milliseconds](runs.csv)

Only opening the app qualified, so none of the three has a speed grade. Granola was not timed, because its terms don’t allow benchmarking.

## Jobs

- **Open after quitting:** from activating the closed app to its default screen with a way to open a meeting. We checked the next action outside the timing.
- **Read a saved passage:** from home, including the navigation each app needs, to selectable saved text with the meeting’s title. Yogurt and Anarlog showed a memo we had entered; Meetily showed a transcript.
- **Find a meeting by title:** from pasting a title into an empty search field to one matching result that can be selected.

## Timing

The recorder kept a new frame when any color channel changed by more than 8 of 255, so smaller changes at the end of a fade could be missed. An end had to hold for at least another half second, which isn’t counted. Two readers judged masked pictures without seeing the times. They agreed on 35 of 45 finishes; the other ten were the Anarlog notice and the Meetily transcript fade described below.

A job counts toward a grade only if at least one app’s median is one second or more, both with all five rounds and with any one round left out. A grade needs three such jobs.

| Median, seconds         | Yogurt | Anarlog | Meetily | Counts |
| ----------------------- | -----: | ------: | ------: | ------ |
| Open after quitting     |  0.954 |   0.859 |   1.225 | Yes    |
| Read a saved passage    |  0.225 |   0.072 |   0.619 | No     |
| Find a meeting by title |  0.493 |   0.066 |   0.066 | No     |

With any one round left out, Meetily’s opening median stays between 1.222 and 1.240 seconds, and no other job reaches a second. The 60 Hz pictures can’t separate Anarlog and Meetily on title search.

Two finishes could be read another way:

- Anarlog showed a notice shortly after its meeting list settled. The table uses the settled list. Waiting for the notice to disappear gives a median of 5.162 seconds for opening, which changes which app opened fastest. We didn’t click a meeting while the notice was showing.
- Meetily’s passage was readable at a median of 0.419 seconds and stopped moving and darkening at 0.619. The table uses the later time.

Neither reading changes which jobs count.

## Not measured

We didn’t time starting a recording, completing a transcript or writing a summary, because we couldn’t confirm the same visible result in all three apps. No app was penalized for this.

Rehearsals and a few captures with setup problems are not in the counted rounds.

## An earlier test that isn’t used

A December 27 test of these apps on a different Mac is a separate set of times. Its opening times are void: its timer counted changes too faint to see. None of its times appear here.
