# What survives an SVG round trip?

We imported and re-exported eight 96 × 96 SVGs through two design engines on December 19, 2026. Chromium 159 rendered the inputs and outputs at their original size. We counted pixels where any red, green, blue or alpha value changed. Each engine ran twice per file, reversing order on the second pass. Every count repeated.

| Example                | FigCraft changed pixels | OpenPencil changed pixels |
| ---------------------- | ----------------------: | ------------------------: |
| Transparent background |                       0 |                         0 |
| Solid fill             |                       0 |                         0 |
| Linear gradient        |                       0 |                         0 |
| Group opacity          |                       0 |                         0 |
| Rectangular clip       |                       0 |                         0 |
| Reused shape           |                       0 |                         0 |
| Rounded corners        |                      87 |                        88 |
| Dashed line            |                     180 |                       144 |

A small difference can matter more than the count suggests. In the [original](dash.svg), eight purple pixels alternate with four blank ones. [FigCraft](FigCraft-dash.svg) adjusted the spacing. [OpenPencil](OpenPencil-dash.svg) returned a solid stroke. For the [rounded square](rounded.svg), the [FigCraft](FigCraft-rounded.svg) and [OpenPencil](OpenPencil-rounded.svg) changes were around the curved edges.

## Reproduce

Copy this directory into an empty temporary project. Install the dependencies with npm install and the browser with npx playwright-core install chromium. Run node run.cjs /path/to/figcraft-web-dist > local-results.json. Use a trusted local FigCraft web distribution with the control API. The runner generates input and output SVGs in the working directory. [Cases](cases.json) · [Runner](run.cjs) · [Recorded results](results.json)

FigCraft was built from f06c27840905765f90093251a72b0d800afb3be3 with Agent-Native integration, without the page-order mod. Its WASM SHA-256 was 66896b73fdce67a1b9f9080322019ac49cb2c14925e7b81f42c0ed2a71e8767e. We called file.import and file.exportSvg. OpenPencil used its published core and scene graph 0.18.0 directly, with transparentFrame enabled to preserve transparent backgrounds. We did not test the current Store version of OpenPencil. Browser shims supply the package’s Node path, process and URL imports. Neither program contacted a hosted design service.

The examples isolate simple features. Pixel equality at one size cannot tell you whether the original layers are editable, whether all drawings will survive or how long an app takes to load. The different command interfaces make their execution times unsuitable for ranking editors. We did not run Figma.
