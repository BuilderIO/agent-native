# Editing a long document in StackEdit and Zettlr

On December 26, 2026, we ran StackEdit in Chrome 159.0.8154.113 and the desktop version of Zettlr 4.11.1 on the same Mac running macOS 26.6.2. StackEdit ran signed out. We loaded it once per round and took it offline before editing. The test covers a document at StackEdit’s 250,000-character limit. Shorter notes may feel different.

## What we edited

The same Markdown survey went into each empty editor. It contained 294 tables and 5,881 instances of the word Draft. A script sent a plain-text paste event to the editor’s paste handler without using the system clipboard. We then clicked Replace All to change Draft to Final throughout the document and pressed Command-Z once to undo that change. We filled in the search and replacement fields before starting the replacement clock.

Each app ran alone in a visible window with a fresh profile and its sandbox on. We used the same local Chromium debugging connection and mock keychain option in both apps. Chrome also used its option to skip the first-run screen. We clicked inside the blank Zettlr editor to focus it before timing in all three rounds. Each app settled for at least 30 seconds. We started with StackEdit in rounds 1 and 3 and Zettlr in round 2.

## What counted as finished

The clock started with each command. We watched a fixed 420 by 350 pixel area in StackEdit’s formatted preview and Zettlr’s formatted editor, then checked the whole document after every job. StackEdit’s time includes the wait for its preview to catch up. We used the first picture showing the final result that stayed still for two seconds. The two confirmation seconds were excluded. A warning icon from Zettlr’s code checker appeared in its margin after the paste. It’s new content, so the paste isn’t finished until the icon is there. It was there in all three rounds, and our recording caught it arriving in two. In round 1, recording stopped first: the last picture, at 2.911545 s, didn’t show the icon yet.

StackEdit always keeps a line break at the end of a document. We allowed one extra final line break in either editor. A missing last line, two extra line breaks or a single changed character failed the check. All 18 results matched. An independent reader who saw the six first-round picture sequences in shuffled order without the times chose the same finishing picture in all six, before we counted the warning icon.

## Time in seconds

| Editor    | Job         |   Round 1 |  Round 2 |  Round 3 |   Median |
| --------- | ----------- | --------: | -------: | -------: | -------: |
| StackEdit | Paste       |  1.526368 | 1.547486 | 1.474578 | 1.526368 |
| StackEdit | Replace all |  3.036920 | 2.947113 | 2.916783 | 2.947113 |
| StackEdit | Undo        |  2.039104 | 2.066733 | 2.065417 | 2.065417 |
| Zettlr    | Paste       | >2.911545 | 2.918482 | 2.917441 | 2.917441 |
| Zettlr    | Replace all |  0.418334 | 0.409143 | 0.388814 | 0.409143 |
| Zettlr    | Undo        |  0.361553 | 0.378744 | 0.360627 | 0.361553 |

The tables themselves showed in Zettlr after 0.238865, 0.227907 and 0.214166 s. The times above also wait for the warning icon. Round 1 took longer than 2.911545 s, so the middle Zettlr paste time is about 2.92 s whatever it was.

We gave full credit up to a tenth of a second beyond the fastest median for each job. We divided each median by that allowance, using a minimum ratio of one, and divided 100 by the geometric mean of the three ratios. StackEdit scored 33.8 out of 100, a D. This test grades only StackEdit. Typora and Zettlr have separate published tests.

In practice, recording pictures added about 126 milliseconds to StackEdit’s median paste time measured over two animation frames. We recalculated the grade with 126 milliseconds removed from every StackEdit paste. We also tried ending every job when the final picture was requested instead of when it arrived. All three jobs still took at least one second in one editor, and StackEdit still earned a D in every calculation, including when we left out each round in turn.

## Correction, December 30, 2026

We first left the warning icon out of the picture comparison, which put Zettlr’s paste at 0.227907 s. Counting it moves the middle time to about 2.92 s, slower than StackEdit’s 1.53 s, and StackEdit’s score from 20.2 to 33.8. The letter is still D. Replace and undo times are unchanged.
