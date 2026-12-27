# Gemini and Open WebUI, December 27, 2026

We alternated which editor went first, starting with Gemini. We took the median of all seven runs, in milliseconds below. Launch began with a fresh browser process and ended when typing worked. For replacement and clearing we verified the full resulting draft.

| App        | Job                           | Rounds 1 through 7                                                   |
| ---------- | ----------------------------- | -------------------------------------------------------------------- |
| Gemini     | Open the editor ready to type | 1302.584, 2088.629, 1366.605, 1855.36, 1316.818, 1304.948, 1305.604  |
| Gemini     | Replace the whole draft       | 7055.121, 7795.408, 345.616, 7072.009, 7018.237, 6902.809, 7046.784  |
| Gemini     | Clear the whole draft         | 151.447, 146.931, 130.151, 152.503, 150.889, 165.873, 158.874        |
| Open WebUI | Open the editor ready to type | 1519.282, 1487.225, 1461.686, 1535.543, 1490.6, 1506.148, 1454.054   |
| Open WebUI | Replace the whole draft       | 467.633, 461.348, 460.727, 439.365, 448.34, 447.637, 455.242         |
| Open WebUI | Clear the whole draft         | 1554.101, 1518.289, 1534.556, 1510.512, 1518.526, 1535.874, 1547.973 |

We decided to extend the test before round four. Three layouts appeared in signed-out Gemini. The quickest replacement happened with a narrower sidebar and a sign-in prompt. That does not establish cause. The excluded paste medians were 757 ms in Gemini and 941 ms in Open WebUI. Gemini paste varied by 145.6%. No messages were sent.
