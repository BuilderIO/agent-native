# Google Photos and hosted Immich, December 27, 2026

We used Chrome 159 on an M4 Mac with 16 GB of memory. Each pair got 24 identical fresh JPEG crops (1.37–1.73 MB total) of [Fronalpstock by Hannes Röst](https://commons.wikimedia.org/wiki/File:Fronalpstock_big.jpg), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). We selected original quality. All six ZIP downloads restored all 24 originals byte for byte.

Immich 4.0.1 ran without machine learning on an eight-core Ubuntu cloud server through an SSH relay. The route transferred 8 MiB at about 36 Mbps up and 15 Mbps down. These times include the connection and server work. We timed upload through the app’s completion message, album creation through saving the title, and downloading all the photos until the ZIP finished.

| Job                         | Rounds  | Google Photos (ms)                     | Immich (ms)                          |
| --------------------------- | ------- | -------------------------------------- | ------------------------------------ |
| Upload 24 photos            | 2, 3, 4 | 9094.299125, 9084.789209, 9574.087     | 11185.402, 10625.678, 10117.797459   |
| Create an album             | 1, 2, 4 | 2677.220833, 3032.802041, 3057.29475   | 3395.208875, 2958.3525, 2946.383584  |
| Download the album as a ZIP | 1, 2, 4 | 8797.789375, 12482.688291, 5386.256417 | 1480.57975, 1682.934459, 1505.963792 |

We excluded the walkthrough. Immich’s upload panel cleared before we read the first completion count. Selection failed before album timing in round 3. We excluded both sides of the affected pairs and kept three pairs per job. Immich went first for uploads in rounds 2 and 4. Google Photos went first for albums and ZIP downloads in rounds 1 and 4. The range divided by the median was 80.7% for Google Photos downloads and 15.2% for Immich albums.
