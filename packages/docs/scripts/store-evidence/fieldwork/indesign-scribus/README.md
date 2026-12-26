# Scribus and DesignCraft speed test (Linux)

December 26, 2026. We timed Scribus 1.6.1 (Ubuntu package `1.6.1-0ubuntu7`) and DesignCraft 0.22.0 web in Chrome for Testing 159.0.8154.112 (empty profile per round, Chrome sandbox on, hardware WebGL verified on the graphics card, no browser automation protocol attached) on one dedicated Linux machine (Ubuntu 24.04.5 LTS, 16-core Intel Xeon at 2.20 GHz, 62 GB of memory, NVIDIA L4 graphics card, system update services turned off). Both apps ran on hardware Xorg at 1920x1080 in a 1440x900 window, one app open at a time.

Why a separate test: Scribus 1.6 searches and replaces within one linked text story at a time, so it cannot replace all 52 labels sitting in 52 separate text frames in our 112-page Mac book. To run three equal jobs in both apps, we built a deterministic 37.5 MB 240-page US Letter IDML book containing 240 distinct embedded 1400x540 JPEG plates (so neither app can deduplicate repeated images) and one linked text story threading through all 240 pages (502 sections, 98,392 words, 2,510 whole-word uppercase occurrences of `LANTERN`, zero `BEACON`), formatted in Source Sans 3 Regular and Bold. These results cover only this book and this Linux machine; DesignCraft’s live speed grade on the InDesign page stays its Mac result against InDesign.

- **Opening:** from pressing Return in the Open file window until the first page has finished appearing (settled for 12 seconds).
- **Replacing:** from clicking Replace All (Scribus) or Change All (DesignCraft) for whole-word case-sensitive `LANTERN` to `BEACON` until the 2,510-match confirmation appears and page 1 stops changing (settled for 12 seconds).
- **Exporting:** from clicking Save (Scribus) or OK (DesignCraft) with matched settings (all 240 single pages, no PDF/X standard, no bleed or marks, untagged, images compressed without downsampling, Source Sans 3 embedded) until the PDF file stops changing on disk (settled for 5 seconds).

Starting the apps and filling dialogs weren’t timed. Both apps did five alternating rounds (DesignCraft first in rounds 1, 3 and 5; Scribus first in rounds 2 and 4) and the middle time counts. We checked all 30 end pictures and all 10 exported PDFs before opening the times. [All 30 counted times in milliseconds](runs.csv)

| Job                              | DesignCraft  | Scribus       |
| -------------------------------- | ------------ | ------------- |
| Open a 240-page illustrated book | 6.25 seconds | 10.55 seconds |
| Replace a word in 2,510 places   | 4.21 seconds | 8.87 seconds  |
| Export all 240 pages as one PDF  | 1.85 seconds | 13.90 seconds |

For each job, we divide an app’s median by the fastest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results. A job only counts if at least one app needed a second or more.

Scores: DesignCraft A (100) and Scribus D (34.5). DesignCraft’s published grade remains its Mac result against InDesign; this separate group grades Scribus against DesignCraft on Linux.

## Details

- **Five rounds and spread on Scribus Replace:** Our rules written before round 1 call for two additional alternating rounds when any job exceeds 15% spread after three rounds. After round 3, Scribus’s replace step had taken 9.27, 6.84 and 8.87 seconds (35.5% spread), so we ran rounds 4 and 5 (8.64 and 9.10 seconds) and counted all five rounds. Every other job stayed within 0.7% to 4.4% across all five rounds. Window logs confirm the 2,510-match dialog appeared at 9.38, 6.89, 8.87, 8.83 and 9.10 seconds, matching the frame-settlement clock.
- **Stability checks:** Leaving out any one round gives Scribus 34.2 to 34.8, always a D, and DesignCraft stays an A. Leaving out Open gives Scribus 26.1 (D), leaving out Replace gives 29.1 (D), and leaving out Export gives 54.1 (C).
- **Clock tolerance:** The external X11 frame clock ignores per-channel differences up to 6 of 255 and changes affecting fewer than 30 pixels so a blinking text cursor inside a dialog field does not extend the hold window. Counting single-pixel cursor blinks gives Scribus 26.0, still a D.
- **Dialog setup:** In Scribus’s Search/Replace window, Replace All activates only after one off-clock Search click that finds the first match on page 1.
- **PDF checks:** Every exported PDF from both apps passed automated off-clock validation: 240 pages, 612 x 792 pts (US Letter), untagged, 240 embedded images, only SourceSans3-Bold and SourceSans3-Regular embedded, 0 `LANTERN`, 2,510 `BEACON`, 98,392 words, and exact sorted-letter SHA-256 match against each app’s untouched reference PDF with `LANTERN` replaced by `BEACON`.
- **Warmup, load and voids:** Both apps opened a 28-page warmup IDML file once before each round. Total machine CPU during timed jobs ranged from 3.8% to 6.2% on the 16-core host, with no foreign windows logged (250 ms polling, max sampling gap 103.4 ms). No rounds were voided or set aside.
