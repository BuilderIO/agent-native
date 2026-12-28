# Editing and exporting 20 raw photos

On December 27, 2026, we alternated darktable 5.8.0 and RawTherapee 5.13 on one M4 Mac with 16 GB of memory running macOS 26.6.2. In this two-app test, darktable scored A (100) and RawTherapee D (23.40). The Lightroom guide uses a separate test that included Lightroom Classic.

## Times in milliseconds

| Job                    | App         | Rounds in order                   | Median |
| ---------------------- | ----------- | --------------------------------- | -----: |
| Brighten by one stop   | darktable   | 2013, 2595, 2058, 1684, 2110      |   2058 |
| Brighten by one stop   | RawTherapee | 14367, 14419, 14501, 14534, 14325 |  14419 |
| Export 20 JPEGs        | darktable   | 16056, 15875, 16055               |  16055 |
| Export 20 JPEGs        | RawTherapee | 65836, 65211, 65572               |  65572 |
| Export 20 16-bit TIFFs | darktable   | 22725, 22832, 24346               |  22832 |
| Export 20 16-bit TIFFs | RawTherapee | 65953, 66535, 65137               |  65953 |
| Show the photos        | darktable   | 467, 450, 463                     |    463 |
| Show the photos        | RawTherapee | 260, 282, 256                     |    260 |

Showing the photos took under one second in both apps, so only the first three jobs count. We added two rounds of brightening because darktable’s times varied by 44%. Using its slowest time for that job would still leave RawTherapee at D.

We did not rehearse the final TIFF settings before the first round. RawTherapee’s export times exclude about 0.1 seconds spent adding the photos to the queue. We kept logs, TIFF dimensions, bit depths, file sizes and JPEG checksums. The TIFFs were deleted before hashing.
