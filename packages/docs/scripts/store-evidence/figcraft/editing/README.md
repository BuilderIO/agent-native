# What survives reopening a FigCraft file?

December 2026 · [Results](artifacts/report.json) · [Runner](run.cjs)

- [Auto layout](artifacts/trialA.figcraft). Widening one child moved its neighbor and grew the frame. Reopening the file and resizing again still moved the neighbor.
- [Components](artifacts/trialB.figcraft). A button with a custom label and fill kept both overrides when the main button changed. An untouched instance followed the main button. Resetting the overrides worked after reopening.
- [Figma format](artifacts/trialB.fig). FigCraft read its own export back with editable text and overrides. We later [opened this file in Figma and verified the component links](../../storefront/figma/README.md). Effects, images and prototype links are outside this test.
- [Default SVG](artifacts/trialB-instance1-default.svg) and [text export](artifacts/trialB-instance1-outlineTextFalse.svg). The default outlined the word Cancel. Passing `svgOutlineText: false` kept it as text. This was a native text layer. The [rail ticket](../../rail-ticket/README.md) started as an imported SVG.
- Inspection returned layout and fill properties. This does not establish parity with Figma Dev Mode.
- The browser let us publish a component in a document but refused to attach a local library file. We did not test desktop linking or a team server.

## Store editions

This source check is separate from the file exercise above. The [Store recipes](../../../../public/mods/index.json) pin FigCraft 0.20.0 and OpenPencil 0.19.0-beta.1. Both editors run locally in the Store. The host limits network requests to the editor’s own origin and local blobs.

- FigCraft’s [browser build](https://github.com/storytold/figcraft/blob/7caa0f2a188a0ce83e7d50562dfff50d81705d20/packaging/web/README.md#live-sessions) cannot host a live session or [keep a local library file](https://github.com/storytold/figcraft/blob/7caa0f2a188a0ce83e7d50562dfff50d81705d20/docs/server.md?plain=1#L321-L324). The Store provides no team server and blocks connections to an external one. Reusing a button inside a file works independently of library sharing.
- The [OpenPencil build](../../../../../../mods/openpencil/SOURCE.md) disables Cloud. The editor cannot reach the [signaling services](https://openpencil.dev/overview/privacy) that connect peers. Upstream documents [local component libraries](https://openpencil.dev/user-guide/component-libraries). We haven’t tested cross-file updates in the Store.
- FigCraft’s [HTML exporter](https://github.com/storytold/figcraft/blob/7caa0f2a188a0ce83e7d50562dfff50d81705d20/docs/prototyping-parity.md?plain=1#L108) embeds frame images and links in the file. Overlays and transitions stay in the editor. We haven’t run an offline export in the Store.

## Repeat the checks

Use Node 26 and the same stock web build and slots.fig as the [import test](../../fig-import/README.md). Copy this folder to a temporary directory. Download [Fieldwork](../../../../public/store-preview/samples/fieldwork.figcraft) and put both inputs alongside the runner. Replace DIST with the absolute path to the web build.

```sh
npm install playwright-core@1.63.0
npx playwright-core install chromium
node run.cjs DIST fieldwork.figcraft slots.fig artifacts
node probeLib.cjs DIST
```

The main run tries publishing an empty file. The separate [library check](probeLib.cjs) repeats the operation with a component. The recorded report includes the follow-up observations.
