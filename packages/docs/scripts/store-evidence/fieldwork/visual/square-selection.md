# Selecting and moving one square

On December 21, 2026 we used Adobe Illustrator 2027 (31.0.1 for Apple
silicon) and the Store version of SVG-Edit 7.5.0 in Chrome 159.0.8154.108
on an M4 Max. The 126 files served to Chrome matched the local build.
We checked the [SVG-Edit release](https://registry.npmjs.org/svgedit/-/svgedit-7.5.0.tgz)
against the pinned archive SHA-256
`c64021760e3e39461b9e9ae8c3e9ca42e0dadbbe96b4b6a97cf086d33ab3b3d7`.

## Starting drawing

```svg
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect id="marker" x="206" y="206" width="100" height="100" fill="#087cc0"/>
</svg>
```

Open the SVG in Illustrator. Use SVG-Edit’s `loadFromString` to load
the same document before the test. Both windows measured 1,402 × 1,078
points. At 56.5% zoom in Illustrator and 100% in SVG-Edit, the square
covered about 100 × 100 screen points at 2× display scale.

1. With nothing selected, click 18 points left and 20 points above the
   center of the square. Check that selection handles appear.
2. Start with the original square selected. Press Shift-Right and verify
   that the square and handles move 20 display pixels to the right, with
   no change in size. Undo outside the timer and verify the starting image.

Each mouse or key press lasted 8 ms. We timed the press through the second
consecutive capture matching the calibrated result in a 210 × 148 point
area. We checked it again 280 ms later. We compared the pixels from the
start, finish and later check for all 28 actions, including warmups.

## Paired observations in milliseconds

| Task                           | App               | Round 1 | Round 2 | Round 3 | Round 4 | Round 5 | Round 6 | Median |
| ------------------------------ | ----------------- | ------: | ------: | ------: | ------: | ------: | ------: | -----: |
| Select the square              | Adobe Illustrator |  52.345 |  57.136 |  52.117 |  51.817 |  53.195 |  73.394 | 52.770 |
| Select the square              | SVG-Edit          |  37.151 |  46.949 |  34.788 |  46.064 |  40.344 |  53.720 | 43.204 |
| Move the square 10 units right | Adobe Illustrator |  58.925 |  58.979 |  50.729 | 175.735 |  48.138 |  67.769 | 58.952 |
| Move the square 10 units right | SVG-Edit          |  34.820 |  37.081 |  33.683 |  37.013 |  39.188 |  36.747 | 36.880 |

After one warmup pair per action we alternated which editor went first.
All six pairs passed the memory pressure, paging and image checks, including
the 175.735 ms move in Illustrator. These times include screen capture.
They cover one open shape. File import, complex artwork and VectorCraft
were outside this comparison.
