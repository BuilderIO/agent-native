# CAD and materials · 19 December 2026 Pacific

Standalone releases ran on a shared Apple silicon Mac with macOS 27.2 arm64. Load was uncontrolled. Desktop 0.2.1768 failed its build preflight and was never launched. No commercial comparison app was tested. These tasks do not establish compatibility, parity or relative speed.

## Read the measurements

In [measurements.json](measurements.json), each web key gives the app, run and ordered actions. Coordinates specify clicks or drags, ~ waits in milliseconds and @ captures a screenshot. Subtract first from the final download timestamp in milliseconds and round to one decimal. This includes automation pauses and recording overhead, excluding page startup, disk flush and validation. Each run used a fresh 1280 × 800 context on loopback with service workers and external requests blocked. Texture and material runs 2 and 3 also observed blob clicks. Only browser download events counted.

- CADCraft runs 1–3 saved a closed four-vertex polyline and circle. The separate runLimit sequence checked undo and redo.
- SolidCraft run 1 saved only the SC file. Its time ends at that download. Use runs 2–4 for the full sequence through STL Save. Extents are coordinate spans. The mesh was not tested for manufacturing.
- TextureCraft runs 1–3 used [tile.obj](inputs/tile.obj). The empty OBJ and blank SolidCraft document were separate controls.
- MaterialCraft web runs 1–3 recorded no download. The first two tried SBS and the third tried MCRAFT. Subtract lastClick from finalCapture to check the observation window from the start of the Export action. Missing times remain null. Later downloads cannot be ruled out.
- The independent CLI arrays list arguments, milliseconds and exit status in run order. Use the fourth invocation in each array for the 16-bit export including process startup. The final 7-bit control failed as expected.

The verified rows preserve the original output checks. Image tuples give width, height, bit depth and distinct color count. Each sha covers the DXF, STL, texture ZIP or CLI height PNG. Matching digests indicate identical repeated files. The original builds, videos and generated outputs are omitted.

## Reproduce in a fresh copy of this directory

Use Node 24.14.0, npm, curl, unzip, ImageMagick 7, xmllint, ffmpeg and ffprobe on macOS arm64. The original headless Chromium version was 156.0.8078.4. The commands fetch public archives listed in [archives.json](archives.json), verify their recorded SHA-256 digests and replay the captured action sequences. Allow space for videos. The packaged replay instructions were checked statically only.

```sh
set -e
npm install --no-save playwright-core@1.64.0
./node_modules/.bin/playwright-core install chromium ffmpeg
for script in run material verify; do cp "$script.ts.txt" "$script.ts"; done
node --input-type=module <<'JS'
import fs from 'node:fs'
import {execFileSync as exec} from 'node:child_process'
import {createHash} from 'node:crypto'
const read = file => JSON.parse(fs.readFileSync(file,'utf8'))
fs.mkdirSync('builds/home',{recursive:true})
for (const [id,[url,digest]] of Object.entries(read('archives.json'))) {
  const zip = 'builds/'+id+'.zip'
  exec('curl',['-fL',url,'-o',zip],{stdio:'inherit'})
  if (createHash('sha256').update(fs.readFileSync(zip)).digest('hex') !== digest) throw Error(id)
  exec('unzip',['-q',zip,'-d','builds/'+id])
}
for (const args of [['run.ts',...Object.keys(read('measurements.json').web)],['material.ts'],['verify.ts']])
  exec(process.execPath,args,{stdio:'inherit'})
JS
```

Compare the new verified.json with the verified rows, including downloads for all three web material attempts. Inspect the final screenshots for controls. Timings vary with load and the fixed coordinates depend on matching the viewport and builds.
