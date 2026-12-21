# Rating and flagging a local photo

December 21, 2026 · M4 Max · Lightroom 10.1 and LightCraft 0.22.0 for Mac. We kept three rating pairs and five flag pairs. The filmstrip was hidden for timing. We alternated which app went first after warmup and timed input through the second matching screen capture.

Open separate copies of the same 2,160 × 2,760 JPEG in Lightroom Local and LightCraft Add In Place. In matching 1,402 × 1,078 point windows, press 3 from an unrated, unflagged state. For the second task start with three stars and no flag. Check the stars and both flags in a 203 × 33 point area. The illustration shows the filmstrip for context. Rating rounds 1 and 3 and flag round 1 had page-outs. Rating round 5 fell below the CPU threshold. We kept the 295 ms LightCraft flag response. Lightroom changed the JPEG metadata, but the decoded pixels stayed intact. These timings exclude writing metadata and exporting.

These results apply only to the signed Mac releases. Both apps used the same input (SHA-256 `2b9732a1f490f1cbc227ecb182892e0628764d9b63bd38c8655a1782de196f18`). Each action had one excluded warmup pair and six alternating measured pairs. We dropped both results if memory pressure left normal, paging or swap counters changed, or CPU idle averaged below 50%. Each app had its own reference images. We required a matching start, two consecutive matching target captures and a further match at least 280 ms later. Times include input, drawing and capture. These narrow checks carry no speed grade.

## Accepted observations in milliseconds

| Mac app         | Task                     | Paired rounds in order                  |
| --------------- | ------------------------ | --------------------------------------- |
| Adobe Lightroom | Rate a photo three stars | 43.374, 46.125, 79.456                  |
| Adobe Lightroom | Flag the photo as a pick | 42.241, 53.461, 46.949, 42.422, 46.617  |
| LightCraft      | Rate a photo three stars | 44.330, 38.511, 52.566                  |
| LightCraft      | Flag the photo as a pick | 58.034, 41.382, 295.406, 45.352, 45.485 |

The median gaps were under 2 ms. Lightroom went first in every retained rating pair, so the small difference is inconclusive. We checked toolbar feedback only.
