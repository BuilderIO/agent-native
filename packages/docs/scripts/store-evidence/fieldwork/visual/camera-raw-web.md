# Developing a camera RAW photo in PhotoCraft’s web edition

We opened one RAW photo in the web edition of PhotoCraft 0.24.6 on December 23, 2026. This is the edition Get installs. We used Chrome 159 on a Mac at 1440 × 1000. In the first two runs Chrome had no visible window. In the third it ran in a normal window.

**It developed and saved the photo, but the RAW Develop preview stayed blank.**

| Camera        | Format | Image size  | SHA-256 of the file                                                |
| ------------- | ------ | ----------- | ------------------------------------------------------------------ |
| Canon EOS 80D | CR2    | 6000 × 4000 | `8f28465cee09844ffad95dbd3ec91923717a329c5ec4f3f405f5b4fce83aaea3` |

The file comes from [raw.pixls.us](https://raw.pixls.us/) and is in the public domain (CC0).

## What worked

1. The photo opened in RAW Develop. We typed 1 in Exposure and pressed Enter, and it opened in the editor. The status line said it was developed at +1.00 EV with an AHD demosaic, into 16-bit ProPhoto RGB.
2. We saved it as a PSD. The file was 6000 × 4000 with 16 bits per channel.
3. We closed it and opened the PSD again. It looked the same on screen.

In a second run we opened the photo with Exposure at 0. It was visibly darker than at +1.00.

## What didn’t

The preview in RAW Develop showed an empty checkerboard, and the histogram was empty too. It stayed that way in every run:

| Run                  | Blank at 0           | Still blank after setting +1.00 |
| -------------------- | -------------------- | ------------------------------- |
| Second               | 65 seconds           | 39 seconds                      |
| Third, normal window | 2 minutes 13 seconds | 31 seconds                      |

In the third run, a progress bar beside the zoom menu kept moving and no error appeared. When we pressed Open, the photo appeared in the editor at +1.00 EV about 7 seconds later, at 6000 × 4000 with 16 bits per channel. We didn’t wait longer, or try another photo, browser or computer.

PhotoCraft also listed four warnings at +1.00 and three at 0. The status line cuts the list short, and we couldn’t read all of them. At 0, the part we could read said “raw white level not recorded in a documented tag; assumed full sample range”.

## What this doesn’t show

This is one photo from one camera. We didn’t judge its color. The status line named ProPhoto RGB, but the PSD opened with a Display P3 profile. The [command-line tool in the Mac app](camera-raw.md) is a separate test.
