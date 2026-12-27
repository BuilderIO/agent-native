# GIMP and PhotoCraft on a Mac on December 27, 2026

In a separate Mac test, GIMP saved a PNG faster and PhotoCraft resized the image faster. Opening covers only the wait from the final confirmation until the picture appeared. PhotoCraft already had the file by then. The main grades still use GIMP’s Linux test and PhotoCraft’s test against Compositor.

We used GIMP 3.2.8 and the web edition of PhotoCraft 0.24.6 on an M4 Mac mini with 16 GB of memory and macOS 26.6.2. GIMP went first in rounds one and three. We used the same two-layer 7,680 × 5,760 PSD. Opening excluded PhotoCraft’s file handoff and memory warning. PNG timing ended at the last file change. All six exports matched the original pixel for pixel. All six resized files kept both layers at 3,840 × 2,880. The timer missed PhotoCraft’s second resize, so we repeated just that job in a fresh session.

Raw measurements in milliseconds.

| App        | Task                                      |            Round 1 |            Round 2 |            Round 3 |
| ---------- | ----------------------------------------- | -----------------: | -----------------: | -----------------: |
| GIMP       | Show the picture after final confirmation |  2206.601041674614 | 2192.6045416891575 | 2344.9275000095367 |
| GIMP       | Export the original as PNG                |  1405.506915986538 | 1416.3248340189457 | 1409.7480839788914 |
| GIMP       | Resize to half width and height           | 3152.1967083215714 |  3145.044333308935 |  3145.349666684866 |
| PhotoCraft | Show the picture after final confirmation |  1612.227083325386 | 1595.7935416400433 | 1592.8600416779518 |
| PhotoCraft | Export the original as PNG                |  2034.472000002861 |  2027.449333012104 |  2036.381292015314 |
| PhotoCraft | Resize to half width and height           |  2284.041458338499 | 2297.3544166386127 |  2278.091625005007 |
