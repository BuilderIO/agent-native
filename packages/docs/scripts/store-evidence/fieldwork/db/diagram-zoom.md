# Zooming in and fitting a diagram

We compared the same seven boxes and six directed connectors on December 21, 2026. We opened a native drawing in OmniGraffle 7.26.1 (205.58.4) Free Viewer for Mac and a matching DOT diagram in [Graphviz Online](https://dreampuf.github.io/GraphvizOnline/) using dot 13.1.2 and SVG in Chrome Canary 156.0.8061.0. Both ran on one Apple M2 Pro with macOS 26.5.2 (25F84).

The boxes ran from left to right in a single chain, Pier → Buoy → Point → Tower → Reef → Inlet → Dock. We matched the drawing areas at 1,316 × 678 points on a 2× display and checked the positions of all seven boxes and six connectors. Starting at 90.884% zoom, we clicked the plus button once. At 100%, Tower stayed centered and about 62 points disappeared from each end. We clicked Fit in Window in OmniGraffle or reset pan and zoom in Graphviz Online to bring all seven boxes back into view. The collapsed editor control in Graphviz Online overlapped a small part of the left edge.

We positioned the pointer and waited 500 ms before each click. For both viewers, a monotonic clock measured the time from dispatching a Quartz mouse event to the first matching capture of a 1,316 × 100 strip of the window. We checked the image against a reference, confirmed it immediately and checked it again after 350 ms. These times include input and capture overhead. We excluded earlier observations that used different timing methods for each viewer.

## Accepted pairs

| Action                 | Pair | First viewer    | OmniGraffle (ms) | Graphviz Online (ms) |
| ---------------------- | ---: | --------------- | ---------------: | -------------------: |
| Zoom in                |    2 | Graphviz Online |        17.285459 |            15.631625 |
| Zoom in                |    3 | OmniGraffle     |        15.099750 |            15.907791 |
| Zoom in                |    4 | Graphviz Online |        23.635417 |            18.936042 |
| Zoom in                |    5 | OmniGraffle     |        16.440875 |            14.964417 |
| Fit the entire diagram |    1 | OmniGraffle     |        28.757917 |            16.360791 |
| Fit the entire diagram |    3 | Graphviz Online |        14.786208 |            23.741084 |
| Fit the entire diagram |    4 | OmniGraffle     |        17.851167 |            22.555250 |
| Fit the entire diagram |    5 | Graphviz Online |        18.247958 |            18.789541 |

We alternated which viewer went first across accepted pairs. The Mac ran on AC power. We discarded the whole pair if either run recorded swap activity, any pageouts, at least 1,000 page-ins, disk traffic of at least 20 MB/s or at least 1,000 transfers per second. We excluded both readings from Zoom In pair 1 after 6 pageouts in Graphviz Online and 32 in OmniGraffle. We excluded Fit pair 2 when the disk transfer rate reached 1,206 transfers per second during the Graphviz Online run.

The median zoom times were 16.86 ms in OmniGraffle and 15.77 ms in Graphviz Online. Fit took 18.05 ms and 20.67 ms respectively. In 15 of 16 observations, the new view was already visible in the first frame we captured. The differences between the medians were too small to call a winner. This comparison covers two navigation commands in an open diagram. It does not measure drawing, layout generation or editing.

The [separate route exercise](publication.md) uses a different diagram.
