# Compressing and saving an image

On December 21, 2026, we compared TinyPNG Web Free with standard Squoosh in Safari 26.5.2 on an M2 Pro running macOS 26.5.2. The task was to download a file at least 20% smaller in the same format and dimensions, with the image and transparency intact.

A monotonic clock started when we confirmed the selected original and stopped when the download finished. We decoded and checked each saved file separately. The clock includes network and download interactions. Our Squoosh Save As route required three additional actions. These observations describe the two workflows and cannot establish how fast either encoder runs.

## Images and outcomes

- Alpine, a 640 × 640 JPEG. TinyPNG saved 85.564% and Squoosh saved 92.343% using MozJPEG at quality 75.
- Tide, a 512 × 512 RGBA PNG. TinyPNG saved 72.108% and Squoosh saved 66.860% using OxiPNG at effort 2 with palette reduction. Both retained 1,164 pixels with intermediate alpha. Mean absolute alpha error ranged from 0.01692 to 0.02054 and the maximum error was 12.

## Paired downloads

| Image | Pair    | TinyPNG (ms) | Squoosh (ms) |
| ----- | ------- | -----------: | -----------: |
| JPEG  | J-02    |  2407.553875 |  3759.272875 |
| JPEG  | J-03    |  2244.251417 |  3776.843584 |
| JPEG  | J-05    |  2248.575333 |  3735.805625 |
| PNG   | P208-02 |  1876.361375 |  5844.019042 |
| PNG   | P208-03 |  1997.386208 |  5876.434500 |
| PNG   | P208-05 |  1907.351583 |  6127.698500 |

J-01 did not finish. Paging disqualified J-04 and P208-01. Memory and disk activity disqualified P208-04. We kept the existing JPEG series. The first PNG series yielded just two valid pairs, so we ran a new PNG series and kept the two sets separate. The earlier [single-app compression tests](README.md) used different images.
