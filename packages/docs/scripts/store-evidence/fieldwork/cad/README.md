# CAD and materials · December 19, 2026 Pacific time

We checked what the standalone web editions saved on a shared Apple silicon Mac running macOS 27.2. The only timed task shown in the guides is a separate MaterialCraft command-line export. We did not run the desktop editors or their commercial counterparts. These checks give no basis for a speed ranking.

## Read the measurements

The [records](measurements.json) list the inputs and downloads for each browser run under `web`. Each key starts with the app and run, followed by actions in order. Coordinates specify clicks or drags. A tilde marks a scripted pause in milliseconds and an @ sign marks a screenshot. Each run used a fresh 1280 × 800 browser context on a local server with service workers and external requests blocked. We counted browser downloads only. The second and third TextureCraft and MaterialCraft runs also checked for file links created in memory.

- **CADCraft 0.21.0.** All three DXF files contained a closed four-vertex polyline and a circle. In the separate `runLimit` check, Undo removed the circle and Redo restored the original DXF byte for byte.
- **SolidCraft 0.62.0.** The first attempt saved only the SC project. Attempts two through four also saved an STL. All four projects contained nine features. The three meshes each contained 14,828 triangles and spanned 80 × 50 × 22 coordinate units. We did not test print readiness.
- **TextureCraft 0.7.3.** We painted one stroke on [tile.obj](inputs/tile.obj). Each ZIP contained five 1,024 × 1,024 maps. The stroke appeared in base color. The metallic and height maps stayed uniform. The empty OBJ and blank SolidCraft document were separate controls.
- **MaterialCraft 0.5.0.** The browser recorded no download before the final screenshot in two SBS attempts and one MCRAFT attempt. A later download was possible.
- **MaterialCraft CLI 0.5.0.** The `cli` arrays list command arguments, elapsed milliseconds and exit status. The fourth command in each sequence exported a 16-bit height map. Its duration includes process startup and excludes graph creation and rendering. Background load varied. The final command requested an invalid depth of seven bits and failed as expected.

The `verified` rows describe the files. Each image entry gives width, height, bit depth and distinct color count. Each SHA-256 digest covers the DXF, STL, texture ZIP or CLI height PNG. The three files of each kind matched byte for byte. The original builds, videos and output files are omitted.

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

Compare the new verified.json with the verified rows, including downloads for all three web material attempts. Inspect the final screenshots for controls. The fixed coordinates depend on matching the viewport and builds. Command-line durations vary with load.
