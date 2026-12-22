# CAD and materials · December 19–22, 2026

## Mac desktop checks

We ran each task once in the native Apple silicon editor on December 22. We checked the results without timing the apps. We didn’t run AutoCAD, Substance 3D Painter or Substance 3D Designer.

### [CADCraft 0.21.0](https://github.com/storytold/cadcraft/releases/tag/v0.21.0) on M2 Pro

Open the [five-circle practice plate](../../../../public/store-preview/samples/five-circles.dxf). The 120 × 60 border encloses four holes on DRILL and a center mark on MARK. Choose **View → Zoom → Window** and click opposite corners around the yellow mark at (60, 30). Then choose **View → Zoom → Extents**. The first view change isolated the center circle. The second restored the full plate. The opening and restored images matched byte for byte.

### [TextureCraft 0.7.3](https://github.com/storytold/texturecraft/releases/tag/v0.7.3) on M2 Pro

Opening [tile.obj](inputs/tile.obj) directly in macOS failed. Importing the same file into a new project worked.

1. Choose **File → New Project** and select the OBJ as the 3D mesh. Use Default (OpenPBR), 1,024 × 1,024 and OpenGL normals. Leave Rebuild mesh UVs off.
2. Export the blank tile using **File → Export Textures**. For both exports use the Default set, texture-set resolution, Document channels + Normal + AO (No Alpha) and infinite dilation. Use separate empty folders.
3. On Layer 1 set the brush base color to sRGB `#EB1010`, metallic to 0 and roughness to 0.30. Set size to 13, flow and stroke opacity to 100 and spacing to 10.
4. Drag once from (18%, 50%) through (40%, 73%) to (83%, 25%) of the UV square, measured from the top left. The red checkmark appeared in both views. Export again.

Each export produced five 1,024 × 1,024 PNGs. No separate ambient occlusion file appeared. We counted a pixel once if any component differed from the blank export at the same position.

| Map        | Changed pixels | Result                                   |
| ---------- | -------------: | ---------------------------------------- |
| Base color |        143,595 | Red checkmark                            |
| Roughness  |        144,044 | Checkmark with lower roughness           |
| Normal     |          4,325 | Red and green each differed by one level |
| Metallic   |              0 | Uniform black                            |
| Height     |              0 | Uniform 16-bit value of 32,768           |

We checked the recorded counts against the saved histograms. The original texture exports were removed after the run, so we couldn’t repeat the pixel comparison independently.

### [MaterialCraft 0.5.0](https://github.com/storytold/materialcraft/releases/tag/v0.5.0) on M4 Max

Generate the sample with the bundled command-line tool in an empty folder. Run `materialcraft-cli new atomics Dial.sbs --size 1024 --name Dial`. Open the SBS in the Mac editor. Right-click Dial in Explorer, choose Export outputs, and select PNG and 16 bits. Leave both outputs selected with automatic color space and export into an empty directory.

The editor saved one file, `Dial_height.png`. The height preview was 512 pixels wide. The saved PNG was 1,024 × 1,024 with 16 bits per channel, full opacity and 19,092 distinct gray levels. Its SHA-256 matched all three earlier command-line height exports in [the records](measurements.json). Brightness Value displayed 0.7 and produced no separate bitmap. This check covers one graph and one image output.

## Earlier web and command-line checks

On December 19 we checked the standalone web editions on a shared Apple silicon Mac running macOS 27.2. Only a separate MaterialCraft command-line export was timed. These checks give no basis for a speed ranking.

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
