# T3 Code and Emdash

December 27, 2026

We used T3 Code Beta 0.1.17 and Emdash 1.2.24 with a sample local Git project on an M4 Mac with 16 GB of memory and macOS 26.6.2. We left the network on but made no model calls or pushes. We added up 12 cycles from clicking to open a terminal until the new prompt had focus and from closing it until the original prompt regained focus, including T3 Code’s confirmation. We timed printing an 88 MB file from pressing Enter through the last line and a fresh prompt. After quitting, we timed each launch until the project name appeared and the terminal control was usable. Emdash restores the terminal automatically. In T3 Code you click to open it. We verified the prompt after timing. T3 Code went first in odd rounds. We added rounds four and five because one terminal took 1.05 seconds to open in round two, bringing that round’s total to 2.15 seconds. We kept all five rounds, including the 91.7% spread for that job.

Milliseconds in round order

| App     | Task                               | Times                                                                                       |
| ------- | ---------------------------------- | ------------------------------------------------------------------------------------------- |
| T3 Code | Open and close a terminal 12 times | 1131.546668, 2145.7855, 1132.023379, 1123.545916, 1108.197915                               |
| T3 Code | Print 4 million lines              | 1167.698974609375, 1251.65966796875, 1186.395263671875, 1226.67578125, 1204.751953125       |
| T3 Code | Reopen the saved project           | 1144.156291, 1139.949875, 1086.514625, 1080.413708, 1079.931375                             |
| Emdash  | Open and close a terminal 12 times | 1296.111627, 1329.337912, 1331.889164, 1279.566749, 1294.101084                             |
| Emdash  | Print 4 million lines              | 2343.813232421875, 2291.16845703125, 2237.683349609375, 2334.920654296875, 2273.14892578125 |
| Emdash  | Reopen the saved project           | 1883.056167, 1908.816417, 1893.393709, 1893.19725, 1902.51875                               |
