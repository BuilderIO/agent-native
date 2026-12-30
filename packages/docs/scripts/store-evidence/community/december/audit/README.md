# How often did two readings agree?

A second AI reviewer read 385 original Hacker News comments for 393 product judgments. Eight comments covered two products. The reviewer knew the sample sizes but did not see the earlier labels or summaries until the [second ratings](verdicts.frozen.jsonl) were saved. The reviewer read each comment on its own, without its parent thread.

The two readings agreed on 323 of 393 judgments (82.2%). None went from positive to negative or the reverse. In 55 cases one reviewer saw a trade-off where the other saw a clear preference. The second reviewer would exclude 15 more as lacking a clear firsthand verdict. The charts retain the first reading. Agreement measures how consistently we interpreted this sample, not how well it represents customers.

Run `python3 compare.py` in this directory to verify the [frozen file](freeze.json) and compare both readings. For an original comment, append its numeric ID to https://news.ycombinator.com/item?id= in a browser. Reddit is outside this check.
