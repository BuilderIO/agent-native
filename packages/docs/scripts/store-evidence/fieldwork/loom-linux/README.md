# Separate ten-minute video check on Linux

Median of three rounds per job · Linux · December 27, 2026

We used the same ten-minute synthetic 1080p video at 30 frames per second in both apps on a 16-core Ubuntu 24.04 machine without a graphics chip. Both apps ran signed out. Clips and its storage ran locally. We alternated which app went first over three rounds and checked every jump and both files.

The final jobs did different work. Clips saved the stored original unchanged in 6.3 seconds (438 MB). Cap used the processor to encode a new video in 169 seconds (1.42 GB). These Linux times do not count toward the grades.

Times in milliseconds, in round order. Each job uses the median of all three runs.

| App                | Task                      | Round 1 | Round 2 | Round 3 |
| ------------------ | ------------------------- | ------: | ------: | ------: |
| Cap                | Import a ten-minute video |   37173 |   37063 |   37234 |
| Cap                | Jump to eight positions   |    4692 |    4699 |    5626 |
| Cap                | Save the full video       |  169185 |  169159 |  169204 |
| Agent-Native Clips | Import a ten-minute video |   94776 |   94784 |   95046 |
| Agent-Native Clips | Jump to eight positions   |    4841 |    6097 |    5900 |
| Agent-Native Clips | Save the full video       |    6319 |    6319 |    6319 |
