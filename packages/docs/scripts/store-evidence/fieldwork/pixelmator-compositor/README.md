# Pixelmator Pro and Compositor speed test

December 25, 2026. We timed each app on its own Mac mini of the same model (M4, 10 cores, 16 GB of memory, macOS 26.6.2). We used Pixelmator Pro 5.0 from the App Store and Compositor 1.9.5, build 91, in a separate test copy. We haven’t timed Compositor 2.1.1, the version used for most checks in the comparison.

The picture is one we made ourselves: a PSD of 10,240 by 7,680 pixels with two layers. These results cover only this one picture.

- **Opening:** from the click until the picture has stopped changing, plus a click on the other layer until that has finished.
- **Exporting a PNG:** from the first click until the file is completely written.
- **Shrinking it to half its width and height:** from the first click until the smaller picture has stopped changing, plus a click on the other layer until that has finished.

Starting the app and typing a file’s location weren’t timed. Before the timed opening, the app had already opened this picture and a second one. Each app did every job three times and the middle time counts. A separate reader checked the pictures of all rounds without seeing the times. [All 18 counted times in milliseconds](runs.csv)

| Job                                       | Pixelmator Pro | Compositor   |
| ----------------------------------------- | -------------- | ------------ |
| Open a 10,240 × 7,680 PSD with two layers | 1.81 seconds   | 2.64 seconds |
| Export it as a PNG                        | 2.73 seconds   | 1.64 seconds |
| Shrink it to half its width and height    | 1.19 seconds   | 1.50 seconds |

For each job, we divide an app’s median by the fastest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results. A job only counts if at least one app needed a second or more.

Scores: Pixelmator Pro B (86.0) and Compositor B (85.3). Neither app is fastest overall. The letters compare these two apps only. PhotoCraft wasn’t part of this test.

## Details

- The two Macs’ processors were within 1% of each other in our standard speed check. Writing to disk was about 5% slower on Compositor’s Mac. With either app 5% faster or slower, Pixelmator Pro gets 84.6 to 87.5 and Compositor 82.5 to 88.2, always a B.
- Without any one round, Pixelmator Pro gets 85.8 to 86.3 and Compositor 85.2 to 85.5.
- We allow a tenth of a second for each job. If we allowed it for each click, Compositor would get an A (94.1) and Pixelmator Pro would keep its B (89.2).
- Our clock ignores a change of up to 6 of 255 color levels. If Pixelmator Pro’s pictures had really ended 0.06 seconds later than our clock says, Compositor would get an A (93.1). We saw nothing above that limit after the clock stopped, in any round.
- We resized with Nearest Neighbor in both apps. Pixelmator Pro normally uses Bilinear, and we set it back to that before every round. Choosing the method doesn’t count.
- After the picture was finished, we waited two seconds before clicking the other layer. That pause doesn’t count. We added it because Compositor’s layer list sometimes didn’t have the keyboard focus when we clicked a layer right after opening. The layer was selected either way.
- Compositor shows a small “Working...” sign at the bottom right. It lay outside the area we watched, so our clock doesn’t wait for it to go away.
- We checked every result. The PNG matched the original in every pixel, and the smaller picture had the right size and both layers. Compositor’s PNG has a fourth channel for transparency, Pixelmator Pro’s doesn’t. Every pixel in both is fully opaque.
- Other programs used less than 9% of the Mac’s processor in every counted round, in both apps.
- We set aside two earlier series of Pixelmator Pro. In the first, our own tool stopped both attempts before a timed job began. The second had three finished rounds, but we then added the two-second pause for both apps and measured again.
- We set aside three earlier series of Compositor. The first stopped before a timed job, because the layer list didn’t have the keyboard focus. The second stopped during the PNG job, because our own check was too strict about a slight flicker on the Save button. The third had three finished rounds, but our clock had waited for the same kind of flicker, so we watched a smaller area and measured again.
- We never looked at the times of either finished series that we set aside.
- One attempt in Compositor’s final series doesn’t count. Compositor drew its layer list one dot higher after opening, and our tool stopped before any job that counts.

## Separate three-app check on December 27, 2026

We timed a different, synthetic 8,192 × 6,144 PSD with three pixel layers on one M5 Mac with 48 GB of memory and macOS 27.2. Opening included selecting another layer and confirming PhotoCraft’s memory prompt. Saving ended at the last file change. All 18 exports passed verification. All nine saved PSDs reopened with the three named layers.

Median seconds over three rounds, with and without background work between clicks.

| App                       | Time counted              |  Open | Full PNG | Layered PSD |
| ------------------------- | ------------------------- | ----: | -------: | ----------: |
| Pixelmator Pro 5.0        | Timed actions             | 2.425 |    2.708 |       2.445 |
| Pixelmator Pro 5.0        | Including background work | 2.425 |    9.415 |      10.581 |
| Compositor 1.9.5          | Timed actions             | 2.541 |    4.262 |       4.036 |
| Compositor 1.9.5          | Including background work | 2.541 |    4.262 |       4.036 |
| PhotoCraft 0.24.6 (local) | Timed actions             | 3.137 |    3.280 |       4.354 |
| PhotoCraft 0.24.6 (local) | Including background work | 3.137 |    3.280 |       6.525 |

Counting that work changes the winner for both saves and all three letters. We count it, the same rule we set for our repeat of the PNG export. We chose this after seeing both results, so we show both. With it, Compositor gets 92.4, PhotoCraft 79.9 and Pixelmator Pro 52.0. Without it, they get 74.5, 73.9 and 100. The December 25 test used a different picture and included resizing. The December 25 processor logs sampled activity about every tenth of a second. In two of three rounds, Pixelmator Pro kept working for about 0.7 seconds after the time we counted for the PNG export. Adding that would lower its score to about 79, still a B. Its B is a close call: counting every small burst of activity while the save window was open, even redrawing the window, would bring it to about 72, a C.
