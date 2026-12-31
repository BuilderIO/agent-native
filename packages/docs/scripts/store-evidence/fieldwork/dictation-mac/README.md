# Dictation on December 27, 2026

We played the same three synthetic English recordings through a virtual microphone on one Mac at 48 kHz. Handy 0.10.3 and Hex 3.9.1 used Parakeet Unified English. OpenWhispr 1.12.8 used Ribbon 1 with cleanup off. We started the clock when we released the stop key and stopped on the first screen frame showing the final text in an empty text field. We checked the preceding frame too. Each of the first three apps went first once. We used the middle of three times per recording. The recordings lasted 2.822, 64.364 and 66.365 seconds. Recording time is excluded.

Handy showed the final text in under 0.4 seconds after we stopped recording. In all three garden tests, OpenWhispr wrote “overlooking theoking the water” instead of “overlooking the water”. The timer covers only the wait for the finished text after we released the shortcut, across three recordings of different lengths.

The order rotated from Handy, Hex, OpenWhispr to Hex, OpenWhispr, Handy and then OpenWhispr, Handy, Hex. Two truncated labels on blank starting frames prompted additional checks of the intact frames and timestamps. We kept all 27 runs. In a later session on the same M4 Mac mini we played the same recordings to Wispr Flow 1.6.1959 with its default English settings. All nine runs had a blank frame just before the complete text appeared. The Mac stayed online for all four apps.

| App        | Recording                       | Milliseconds in round order                                |
| ---------- | ------------------------------- | ---------------------------------------------------------- |
| Handy      | Meeting sentence (2.8 seconds)  | 291.7319583296776, 299.1452499628067, 276.7508749961853    |
| Handy      | Garden description (64 seconds) | 353.4935417175293, 355.7624999284744, 347.1421250104904    |
| Handy      | Weekly update (66 seconds)      | 342.9789583683014, 336.10116666555405, 329.345583319664    |
| Hex        | Meeting sentence (2.8 seconds)  | 386.78891664743423, 393.98508328199387, 410.7803750038147  |
| Hex        | Garden description (64 seconds) | 1354.277499973774, 1388.8760417103767, 1401.699583351612   |
| Hex        | Weekly update (66 seconds)      | 1386.949458360672, 1421.5957916975021, 1395.3328749537468  |
| OpenWhispr | Meeting sentence (2.8 seconds)  | 1080.0087916254997, 1036.8857083320618, 1087.4306250214577 |
| OpenWhispr | Garden description (64 seconds) | 2366.980875015259, 2366.782416641712, 2353.303291618824    |
| OpenWhispr | Weekly update (66 seconds)      | 2046.8394583463669, 2039.2304166555405, 2053.051291704178  |

### Later session on the same Mac — raw times

| App        | Recording                       | Milliseconds in round order                              |
| ---------- | ------------------------------- | -------------------------------------------------------- |
| Wispr Flow | Meeting sentence (2.8 seconds)  | 488.3208333849907, 487.00066661834717, 546.9831249713898 |
| Wispr Flow | Garden description (64 seconds) | 871.6925833821297, 1002.438416659832, 924.1284166574478  |
| Wispr Flow | Weekly update (66 seconds)      | 920.2604583501816, 886.8642500042915, 912.1290000081062  |

## Middle times after releasing the shortcut

| App        | Meeting  | Garden   | Weekly update | All words correct | Connection          |
| ---------- | -------- | -------- | ------------- | ----------------- | ------------------- |
| Handy      | 292 ms   | 353 ms   | 336 ms        | 9/9               | Online, local model |
| Hex        | 394 ms   | 1,389 ms | 1,395 ms      | 9/9               | Online, local model |
| OpenWhispr | 1,080 ms | 2,367 ms | 2,047 ms      | 4/9               | Online, local model |

### Later session on the same Mac — middle times

| App        | Meeting | Garden | Weekly update | All words correct | Connection |
| ---------- | ------- | ------ | ------------- | ----------------- | ---------- |
| Wispr Flow | 488 ms  | 924 ms | 912 ms        | 9/9               | Online     |

We ignored punctuation, capitalization, spacing and numbers written as digits when checking words. Wispr Flow wrote “10” and “8” as digits and left out a comma after “place”. OpenWhispr repeated “discuss the” and inserted “theoking” in all three garden runs. It repeated “fruit to” or “fruit” in two weekly updates. We checked the words separately from the times.
