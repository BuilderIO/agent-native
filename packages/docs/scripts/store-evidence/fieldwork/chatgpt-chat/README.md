# Opening chats and editing long drafts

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
