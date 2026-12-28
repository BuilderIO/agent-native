# Editing a long draft in ChatGPT, Open WebUI, Jan and Gemini

December 28, 2026 · One M4 Mac with 16 GB of memory, macOS 26.6.2. Open WebUI 0.14.3 (local server already running, sign-in off), Jan 0.8.8 on the desktop, ChatGPT and Gemini signed out. The three web apps ran in Chrome 159.0.8154.113. None of the apps had saved chats, and nothing was sent to an AI.

## What was timed

The four jobs were fixed before round 1. Real keys, screen recorded at 60 frames a second. Every job stops at the first frame showing a typed x.

- **Open and type a letter:** the app is fully quit; the clock starts at the launch call, which for the web apps includes starting Chrome. x is typed every 30 ms until one shows.
- **Paste:** Command-V into the empty box; x is sent once, when the new last line shows.
- **Replace:** Command-A over the draft, then Command-V; same x rule.
- **Clear:** Command-A, then Backspace; x is sent once, when the box is empty.

The file is a pump on/off log: a heading, 14,400 lines of 0 or 1 and a closing line, 28,900 characters. Signed-out Gemini cuts drafts at 32,000 characters. Round 1 ran ChatGPT, Open WebUI, Jan, Gemini, and each later round started one app further along. A practice run is left out. Every draft check matched (Open WebUI's copied text has extra blank lines), and nothing reached the 120-second limit. Other load on the Mac was 0.9% to 6.2%.

## Times in milliseconds, in round order

| App        | Job                          |        R1 |        R2 |        R3 |       R4 |       R5 |       R6 |       R7 |
| ---------- | ---------------------------- | --------: | --------: | --------: | -------: | -------: | -------: | -------: |
| ChatGPT    | Open and type a letter       |  1123.037 |   774.670 |   986.658 |  795.598 |  875.705 |  806.926 |  856.261 |
| ChatGPT    | Paste a 28,900-character log |   743.988 |   741.448 |   740.559 |  744.710 |  745.004 |  739.970 |  738.425 |
| ChatGPT    | Replace the whole draft      |  1282.764 |  1292.541 |  1279.097 | 1298.677 | 1286.915 | 1286.265 | 1295.466 |
| ChatGPT    | Clear the whole draft        |   977.416 |   979.313 |   970.337 |  974.840 |  988.931 |  966.465 |  981.911 |
| Open WebUI | Open and type a letter       |  1013.495 |  1060.263 |   990.277 | 1013.426 | 1023.683 | 1043.589 | 1028.966 |
| Open WebUI | Paste a 28,900-character log |  1023.119 |  1061.322 |  1005.316 | 1067.139 | 1034.627 | 1055.594 | 1058.691 |
| Open WebUI | Replace the whole draft      |   476.795 |   480.537 |   459.776 |  454.598 |  473.644 |  455.269 |  448.627 |
| Open WebUI | Clear the whole draft        |  1547.697 |  1556.286 |  1534.394 | 1548.662 | 1560.400 | 1558.263 | 1523.357 |
| Jan        | Open and type a letter       |   956.930 |   944.809 |   958.385 |  963.219 |  962.073 |  940.248 |  968.502 |
| Jan        | Paste a 28,900-character log |   339.138 |   355.114 |   354.310 |  370.047 |  354.583 |  354.156 |  370.090 |
| Jan        | Replace the whole draft      |   405.361 |   396.437 |   403.843 |  417.558 |  420.789 |  417.116 |  420.224 |
| Jan        | Clear the whole draft        |   193.702 |   182.343 |   210.498 |  180.939 |  212.415 |  205.065 |  202.223 |
| Gemini     | Open and type a letter       |  1096.126 |  1056.972 |  1030.604 |  989.879 | 1083.657 | 1035.238 | 1005.830 |
| Gemini     | Paste a 28,900-character log |  1397.506 |  1401.866 |  1393.613 | 1411.994 | 1407.597 | 1390.892 | 1409.979 |
| Gemini     | Replace the whole draft      | 11629.262 | 11942.111 | 11528.055 | 8240.332 | 9248.330 | 8246.053 | 8237.146 |
| Gemini     | Clear the whole draft        |   189.929 |   212.411 |   220.719 |  204.064 |  194.446 |  207.009 |  203.898 |

Each job uses the median of all seven rounds. Jan scores 99.95 (A), Open WebUI 52.9 (C), ChatGPT 52.5 (C) and Gemini 36.0 (D). The letters stay the same whichever round is left out. Spreads over 15%: ChatGPT opening 41%, Gemini replacing 40%, Jan clearing 15.3% and Gemini clearing 15.2%.

## Earlier test: saved chats in Open WebUI and Jan (not graded)

Median of three rounds per job · Mac · December 27 and 28, 2026

On an M4 Mac running macOS 27.2.1 we alternated Open WebUI 0.14.3 in Chrome 161 and Jan 0.8.8 on the desktop, starting with Open WebUI. We timed launch until the composer accepted a character. From a library of 2,000 chats we opened a 600-message chat with 300 tables, then switched to another with 300 code blocks and a 512-row table. For each chat we stopped when its last line appeared.

Open WebUI’s separate launch with the server stopped took 5.4 to 6.6 seconds. It doesn’t count toward the grade. We didn’t time ChatGPT or Gemini.

Times in milliseconds, in round order. Each job uses the median of all three runs. We give each app a tenth of a second beyond the fastest median before deducting points.

| App        | Task                                  |  Round 1 |  Round 2 |  Round 3 |
| ---------- | ------------------------------------- | -------: | -------: | -------: |
| Open WebUI | Launch and type a character           | 1198.751 | 1276.253 | 1264.768 |
| Open WebUI | Open a 600-message chat               |   87.895 |   89.976 |   87.734 |
| Open WebUI | Switch to another 600-message chat    |   241.72 |  239.963 |  240.335 |
| Jan        | Launch and type a character           |  689.733 |  682.219 |  716.864 |
| Jan        | Open a 600-message chat               | 2598.371 | 2599.587 |  2566.85 |
| Jan        | Switch to another 600-message chat    | 1878.106 | 1882.459 | 1789.484 |
| Open WebUI | Open with 2,000 chats listed and type | 1036.126 |  991.022 |  891.005 |
| Open WebUI | Paste a 30,000-row report             | 3870.326 | 3809.527 | 3829.758 |
| Open WebUI | Replace the draft with another report | 2239.873 | 2283.672 | 2256.228 |
| Jan        | Open with 2,000 chats listed and type | 3841.030 | 3907.669 | 3840.877 |
| Jan        | Paste a 30,000-row report             |  757.710 |  731.058 |  722.832 |
| Jan        | Replace the draft with another report |  804.825 |  796.467 |  807.972 |

The last three jobs ran on December 28 on an M4 Mac with 16 GB of memory and macOS 26.7, with Open WebUI 0.14.3 in Chrome 161.0.8219.4 and Jan 0.8.8, each with 2,000 saved chats. After a practice round the apps took turns. Opening stops at the later of the typed letter and the saved-chat list. That endpoint was written down before the first counted round. Each pasted draft was checked in full. An earlier set of opening rounds was thrown out because a Jan process had stayed running after quitting.
