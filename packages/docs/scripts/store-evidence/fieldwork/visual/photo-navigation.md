# Confirmed navigation between photos

On December 21, 2026, we moved between the same two previously loaded photos in the signed-out Google Photos web viewer and a local Immich library. Each viewer reached the correct photo in every attempt. Six of twelve pairs also passed the machine activity checks.

| Arrow key                    | Google Photos median | Immich median | Accepted pairs |
| ---------------------------- | -------------------: | ------------: | -------------: |
| Right, first photo to second |            367.03 ms |      65.32 ms |         3 of 6 |
| Left, second photo to first  |            361.59 ms |      62.93 ms |         3 of 6 |

**The timer stopped when both the displayed image and the active viewer state matched.** In every accepted observation, the previous capture already showed the correct pixels in the sampled region. The viewer state still failed a check. These measurements include input dispatch, transitions, state checks and capture time. They cannot establish first visible pixels, physical display latency or server response time.

This small sample compares a hosted album with a local server. It says little about searching a large library, loading an uncached image or uploading new media. We left speed ungraded. The [earlier panning exercise](README.md) used different images and zoom levels and contributes no observations here.

## Viewers and inputs

We used an Apple M2 Pro with 12 CPU cores and 16 GiB RAM on macOS 26.5.2 (25F84). One sandboxed Chromium Headless Shell 156.0.8078.4 process ran two fresh browser contexts with normal caching, no intercepted requests and unchanged transitions. Playwright Core 1.67.0-alpha-2026-12-17 drove a 2,034 × 1,692 viewport at device pixel ratio 1 with sRGB and US English. The pointer stayed at (12, 1670).

- **Google Photos.** We verified the production origin, public share route, album title, signed-out state, three photo links and distinct full viewer routes with zoom, information and navigation controls. We did not capture a deployment build number or script hash. The hosted viewer can change.
- **Immich.** The upstream web app and server reported v3.4.3 in the interface and API, matching the Store version. We ran the upstream ARM64 server outside the Store guest. A local Podman 5.5.2 virtual machine used two virtual CPUs and 2,560 MiB of RAM, PostgreSQL 14.19 and Valkey 9.1.2. Machine learning, maps, reverse geocoding and update checks were off. All 19 queues were idle on four consecutive checks.

Use the first two images in the [public GeoFS wallpaper album](https://photos.app.goo.gl/PQPjN7w4teXA5QC99). Verify the downloaded JPEGs before testing. If the album order changes, match the file digests below. We did not republish the images.

| Photo | Drawn size  | Top left | JPEG SHA-256                                                       |
| ----- | ----------- | -------- | ------------------------------------------------------------------ |
| A     | 2034 × 1412 | (0, 140) | `4fc14bad9bb8331f6dce952a209af48cc4c67fd313cbbac8d4205dfaa6852e49` |
| B     | 2034 × 1144 | (0, 274) | `9feaf523593f53715cd9c2e405982a0ce626ad4ccbf3013c5739841f894b6c05` |

Our private Immich album held only A and B, ordered by descending time, December 16 and 15, 2026 at 10:00 UTC. We verified both downloaded originals and their order. Both viewers drew the photos at natural size. The rendered previews can differ slightly from the JPEGs, so we froze a separate reference for each photo in each viewer. We removed the private album, images and temporary server after testing.

## Timing and verification

We set the acceptance rules before the timed trials. Starting on A, we completed one unscored forward and backward warmup per viewer. We then ran six cycles of Right Arrow followed by Left Arrow and alternated which viewer went first. We made no replacements and discarded no observation based on its relative speed.

Before each action, two samples at least 350 ms apart had to confirm the starting state. We started a monotonic clock immediately before sending the key and recorded the receipt time of the first qualifying compositor PNG. We required the correct viewer path, one active image, a visible document, a fully loaded image at the expected size and position, and the correct pixels in a 256 × 144 region at (120, 340).

The region had to have mean absolute RGB error at most 0.4 against its target reference and above 35 against the other photo on the 0–255 scale. We confirmed the state immediately and again at least 350 ms later, requiring full-image error at most 0.4. We rejected sampling gaps above 50 ms and timeouts above three seconds. The largest accepted gap was 45.24 ms. All accepted target regions and settled full images matched their references exactly.

We required AC power, nominal thermal state, normal memory pressure, load below 12, more than 40 GB free, no competing work and unchanged foreground and physical input. Before scoring we checked quiet intervals of 15 and two seconds. We checked the two seconds before each pair, the pair itself and the following two seconds. Any swap activity or page-out, at least 1,000 page-ins, 20 MB/s or more of disk activity, or at least 1,000 transfers per second excluded both observations. A failure required fresh quiet intervals.

## Attempt log

Times are milliseconds to the first combined match. G means Google Photos and I means Immich. Only accepted pairs contribute to the medians. The two directions used separate decisions in each cycle.

| Cycle and direction | Order    | Google Photos |    Immich | Decision                                           |
| ------------------- | -------- | ------------: | --------: | -------------------------------------------------- |
| 1 right             | I then G |    367.029416 | 65.854917 | Accepted                                           |
| 1 left              | G then I |    361.758666 | 63.090625 | Accepted                                           |
| 2 right             | G then I |    362.120458 | 60.904459 | Accepted                                           |
| 2 left              | I then G |    361.586542 | 62.931541 | Accepted                                           |
| 3 right             | I then G |    377.681875 | 65.317208 | Accepted                                           |
| 3 left              | G then I |    362.632000 | 59.660250 | Excluded for page-ins, page-outs and disk activity |
| 4 right             | G then I |    376.669166 | 62.790875 | Excluded for page-ins and page-outs after the pair |
| 4 left              | I then G |    366.228709 | 59.373708 | Excluded for page-outs                             |
| 5 right             | I then G |    360.439917 | 61.081875 | Excluded for a page-out after the pair             |
| 5 left              | G then I |    360.975541 | 61.663792 | Accepted                                           |
| 6 right             | G then I |    361.107334 | 60.634708 | Excluded for a page-out                            |
| 6 left              | I then G |    361.698417 | 62.268375 | Excluded for page-outs                             |
