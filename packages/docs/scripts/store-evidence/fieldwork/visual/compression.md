# Compressing and saving an image

On December 21, 2026, we compared TinyPNG Web Free with standard Squoosh in Safari 26.5.2 on an M2 Pro running macOS 26.5.2. The task was to download a file at least 20% smaller in the same format and dimensions, with the image and transparency intact.

We used [TinyPNG Web Free](https://tinypng.com/compress) while signed out and the [standard Squoosh editor](https://squoosh.app/editor). Neither site exposed an immutable build identifier. We kept the input format and dimensions. We used Safari build 21624.2.5.11.8 on a 12-core Mac with 16 GB of memory and AC power.

## What the clock includes

We selected the original in the file picker before timing. We started a monotonic clock immediately before pressing Return and checked the destination every 20 ms. We stopped at the first nonempty final file with no partial download. After timing we checked for a stable size and matching SHA-256 after 300 ms, decoded the file and checked fidelity. Every accepted output matched its corresponding warmup file byte for byte.

We waited 500 ms after detecting each visible control before acting. In TinyPNG we clicked the individual Download button. In Squoosh we opened the download context menu, chose Download Linked File As, entered a filename and confirmed. For the PNG we also selected OxiPNG and enabled palette reduction.

**Three extra save actions added 1.5 seconds of scheduled waits** in Squoosh. The JPEG medians differed by 1.51 seconds. These results describe the full workflows, including settings and network transfers. They do not isolate encoding speed.

## Images and outcomes

| Original                 | Input bytes | TinyPNG bytes | Squoosh bytes |
| ------------------------ | ----------: | ------------: | ------------: |
| Alpine, 640 × 640 JPEG   |     391,595 |        56,532 |        29,985 |
| Tide, 512 × 512 RGBA PNG |      98,378 |        27,440 |        32,602 |

Alpine is a synthetic landscape with three mountain ridges and fine ripples. The original used quality 100 and 4:4:4 sampling. TinyPNG saved 85.564% and Squoosh saved 92.343% using MozJPEG at quality 75.

Tide is a sailboat with a feathered transparent edge. TinyPNG saved 72.108% and Squoosh saved 66.860% using OxiPNG at effort 2 with 256 colors, dithering 1.00 and interlacing off. Both retained 1,164 pixels with intermediate alpha (16–239), compared with 1,140 in the original. Mean absolute alpha error ranged from 0.01692 to 0.02054 and the largest error was 12 on a 0–255 scale.

## Verification

We required a complete, correctly oriented, single-frame 8-bit sRGB decode and valid PNG checksums. We applied these limits on the same 0–255 scale to both outputs.

| Check                                                        | Maximum mean absolute error | Maximum root mean square error |
| ------------------------------------------------------------ | --------------------------: | -----------------------------: |
| JPEG RGB                                                     |                           8 |                             14 |
| PNG composited over black and over white, checked separately |                           3 |                              7 |
| PNG alpha                                                    |                           1 |                              4 |

The PNG also had to retain fully transparent and opaque pixels, have 900 to 1,350 intermediate-alpha pixels and stay within a mean absolute alpha error of 10 on the original edge and a peak alpha error of 64.

## Paired downloads

| Image | Pair    | TinyPNG (ms) | Squoosh (ms) |
| ----- | ------- | -----------: | -----------: |
| JPEG  | J-02    |  2407.553875 |  3759.272875 |
| JPEG  | J-03    |  2244.251417 |  3776.843584 |
| JPEG  | J-05    |  2248.575333 |  3735.805625 |
| PNG   | P208-02 |  1876.361375 |  5844.019042 |
| PNG   | P208-03 |  1997.386208 |  5876.434500 |
| PNG   | P208-05 |  1907.351583 |  6127.698500 |

We verified one warmup per app and image, then alternated app order across five fixed pairs without replacement. A failure or interference in either app excluded the whole pair. We also excluded a pair for any swap or pageout, at least 1,000 page-ins, at least 20 MB/s of disk traffic or at least 1,000 disk transfers per second.

J-01 missed the Squoosh download control. J-04 recorded 79 pageouts and P208-01 recorded 71. P208-04 recorded 4,046 page-ins, 73 pageouts and 21.147 MB/s of disk traffic. We kept the existing JPEG series. The first PNG series yielded just two valid pairs, so we ran a new PNG series and kept the two sets separate. The earlier [single-app compression tests](README.md) used different images.
