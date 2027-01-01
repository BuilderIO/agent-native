# PhotoCraft Turbo

Turbo speeds up common edits with the controls you already use.

- Choose **File → Open** to load a layered PSD. Turbo reads 8-bit RGB layers directly into image tiles and keeps them editable.
- When compositing simple layers, Turbo can skip pixels covered by an opaque top layer. Masks and effects still use PhotoCraft’s usual renderer.
- Choose **File → Export → Quick Export as PNG** to save the visible image. Faster compression can produce a larger PNG.
- In **Image → Image Size**, enable Resample and choose **Bicubic**. Enter the new dimensions and click OK.

Disable Turbo to restore the original processing paths.

## In the video

PhotoCraft and Turbo resize the same two-layer 44 MP photo from 7,680 × 5,760 to 3,840 × 2,880 in Chrome. From releasing OK to the first stable redraw, PhotoCraft took 2.29 seconds and Turbo took 1.06 seconds. Both exports decoded to the same pixels.

[Defender by Romain Guy](https://commons.wikimedia.org/wiki/File:Defender_-_Flickr_-_romainguy.jpg) (CC0), cropped and resized.

## In the chart

We measured a separate 44 MP document with two layers of repeating patterns in Chrome on an Apple M4. Turbo can reuse identical rows of pixels, which makes this image particularly favorable.

| Operation           | PhotoCraft |  Turbo |
| ------------------- | ---------: | -----: |
| Open PSD            |     1.75 s | 0.73 s |
| Quick Export as PNG |     2.04 s | 0.53 s |
| Bicubic resize      |     2.22 s | 0.51 s |

Each row shows the median of eight runs. The PNG was 4.8% larger with identical decoded pixels. Results vary by image, device and build.

## Check your own image

Keep the original file. Open the same PSD in each edition, export at the same PNG settings and resize to the same dimensions using Bicubic. Compare the decoded images as well as the export sizes. PNG compression can change file size without changing pixels.
