# Exporting artwork and photos

19 December 2026 · Apple M4 Max, macOS 27.2 · Chrome for Testing 159.0.8154.6 · Playwright Core 1.66.1 · Node 26.13.0.

Five consecutive attempts per task. The pages report the middle observation of five, including browser automation. The Mac was shared with other workloads. Background load varied and some runs overlapped. App startup, sample preparation and subsequent file validation are outside the timers. The operations differ, and we have no equivalent timings for the commercial apps. The web builds ran locally at 1440 × 960 with service workers blocked and page requests restricted to the test origin.

## What worked

| Task                                            |     Median | What we checked                                                                                                                                                                                                                                                                          |
| ----------------------------------------------- | ---------: | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [VectorCraft 0.25.3](vector.json)               |    42.8 ms | [Exported SVG](vector1.svg) kept all 12 shapes and 11 colors from [the sample](fixture.svg). Rounded rectangles became paths. In Chromium, 160 out of 307,200 pixels differed in at least one RGBA channel.                                                                              |
| [DesignCraft 0.22.0](design.json)               |   157.1 ms | The sample magazine produced four pages. The cover headline and text on each page could be extracted. [Page character counts and SVG pixel differences](checks.json). We did not check print readiness or IDML.                                                                          |
| [LightCraft 0.22.0](light.json)                 |   666.7 ms | A 3900 × 3900 photo marked Pick and rated five stars produced a 2048 × 2048 JPEG at quality 90, sRGB. Its XMP included the five-star rating. There was no Pick field in the XMP. The five JPEGs matched a previously verified export byte for byte.                                      |
| [SVG-Edit 7.5.0 with Merge shades](svg.json)    |    65.6 ms | [Merged SVG](merged1.svg) contained all 12 shapes, using six fills. Undo restored every original fill in order.                                                                                                                                                                          |
| [Squoosh with Limit size](sq.json)              | 3,747.8 ms | For the bundled red panda image, MozJPEG dropped from quality 75 and 862,478 bytes to quality 17 and 198,558 bytes. Dimensions stayed 3872 × 2592. An exploratory download before Fit finished returned the prior file. We waited for the finished result in all five measured attempts. |
| [Rank sharpness extension for Immich](imm.json) |    69.5 ms | We supplied a simulated row with a blurred image, unreadable image and sharp image. The mod sorted them sharpest first, unreadable last. It left the existing keep choice alone and restored the original order. This checks only the mod, with no Immich server or library.             |

For the three Craft exports we timed the final confirmation click through saving the download, reusing one open document per app. SVG-Edit ran from the Merge click after preview to dialog dismissal and reading back the fills. Squoosh ran from Fit to the expected ready byte count, polling every 50 ms. Rank sharpness ran from the menu action to the first visible badge. Each mod run used a fresh browser context.

## Repeat the Craft exports

The scripts are portable copies of the recorded actions. They take a browser path and local input files. The reference JPEG check uses the recorded SHA-256 instead of requiring a second JPEG. On macOS install Node, Poppler, ImageMagick and xmllint. Start in the folder containing this README. Use a new empty working directory so the recorded files stay intact. Supply your own Chrome for Testing executable path.

```sh
set -eu
src="$PWD"
work=$(mktemp -d)
cd "$work"
for x in base craft checks web; do cp "$src/$x.ts.txt" "$x.ts"; done
cp "$src/fixture.svg" "$src/sharp.jpg" "$src/blur.jpg" .
shasum -a 256 -c "$src/fixtures.sha256"
printf '%s\n' '{"private":true,"type":"module"}' > package.json
npm install --prefix "$PWD" --ignore-scripts --no-audit --no-fund playwright-core@1.66.1
printf '%s\n' '/path/to/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing' > browser-path.txt
while read -r url sha; do
  name=$(basename "$url" | cut -d- -f1)
  curl -fL "$url" -o "$name.zip"
  printf '%s  %s.zip\n' "$sha" "$name" | shasum -a 256 -c -
  unzip -q "$name.zip" -d "$name"
done < "$src/pins.tsv"
curl -fL https://www.lpi.usra.edu/resources/apollo/images/print/AS11/40/5878.jpg -o AS11-40-5878.jpg
printf '%s  AS11-40-5878.jpg\n' 5a842ab1ff656ac8ef3fe9bf318c947f076ae81f5d20653574b2e921fff2a6fb | shasum -a 256 -c -
node craft.ts design vector light
node checks.ts
```

Inspect the generated JSON and files in the working directory. Browser and encoder versions can affect byte hashes. The scripts use fixed UI coordinates on macOS. If a dialog changes, compare its capture before interpreting a failure.

## Repeat the optional mod tests

The following replay requires access to the Desktop mod sources at revision `9f5baf3723418132c7dc1d3ed1ea1c9c2c5a06c4`. The sources are not redistributed here. Without that checkout, the recorded results and the [test actions](web.ts.txt) can still be inspected. Use the same working directory as above and make a copy of the matching source tree at `desktop/`.

```sh
curl -fL https://registry.npmjs.org/svgedit/-/svgedit-7.5.0.tgz -o svg.tgz
shasum -a 256 -c "$src/archives.sha256"
tar -xf svg.tgz -C "$PWD" package/dist/editor
node web.ts imm svg
git clone https://github.com/GoogleChromeLabs/squoosh.git squoosh
(
  cd squoosh
  git checkout --detach e8d35e0fb66eb16eff6fe8fc773eabcbb7128de3
  git apply ../desktop/agent-native/mods/squoosh/001-local.patch
  git apply ../desktop/agent-native/mods/squoosh/squoosh-limit-size/changes.patch
  npm ci --prefix "$PWD" --legacy-peer-deps
  npm run build
)
node web.ts sq
```

Squoosh used an existing build at the revision above. Its replay checks the exact byte counts observed here, so a different encoder may time out. Inspect the new size before drawing a conclusion.

## Images and credits

Apollo 11 frame AS11-40-5878 by NASA / Edwin “Buzz” Aldrin. [NASA caption](https://science.nasa.gov/resource/apollo-11-bootprint/) and [Lunar and Planetary Institute scan](https://www.lpi.usra.edu/resources/apollo/images/print/AS11/40/5878.jpg). The compression image and the small sharpness samples come from [Squoosh’s bundled demo photo](https://github.com/GoogleChromeLabs/squoosh/blob/e8d35e0fb66eb16eff6fe8fc773eabcbb7128de3/src/shared/prerendered-app/Intro/imgs/demos/demo-large-photo.jpg). The magazine is DesignCraft’s built-in sample.
