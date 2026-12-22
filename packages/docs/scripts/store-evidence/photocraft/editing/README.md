# What stayed editable in PhotoCraft?

December 19, 2026 · PhotoCraft 0.24.6, official web build · Chromium 159

We opened the [Riviera poster](../../../../public/store-preview/samples/riviera.psd) in a browser. All five raster layers appeared separately. The original lettering is pixels, so we added a type layer to test editable text. For each saved copy we reopened the PSD in PhotoCraft. These results alone cannot establish what another editor will preserve.

| Try it with the poster                                                       | Result in PhotoCraft                                                                                                                                                                            | Saved layer records                             |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Select Spring / Title and add a Reveal All mask. Add an Exposure adjustment. | Toggle Last State removed the adjustment and restored it on the next press. After saving and reopening, the mask thumbnail remained. The mask was blank, so this leaves painted edges untested. | [Mask channel and bounds](out-mask-curves.json) |
| Add a Curves adjustment and leave the line straight.                         | The Curves editor reopened. We did not move a point to check a custom curve.                                                                                                                    | [Curves layer](out-curves.json)                 |
| Type HELLO on a new layer and save a copy.                                   | The new layer reopened as editable text.                                                                                                                                                        | [Type layer](out-text.json)                     |
| Convert that text layer to a Smart Object and apply Gaussian Blur.           | Double-clicking the filter after reopening brought back the saved radius of 1 px. Other filters may behave differently.                                                                         | [Smart Object](out-smart.json)                  |

Run `node inspect.mjs your-copy.psd` to inspect the saved layer records. The [reader](inspect.mjs) covers these eight-bit PSD examples. It does not render pixels or test whether the controls work. We checked the controls separately in the editor.

## Photoshop handoff

December 19, 2026 · Photoshop 2027 (28.1.0) on an M4 Mac

Photoshop opened the original poster and all four PhotoCraft exports. **The new headline stayed editable.** Photoshop asked for a replacement for Inter Regular on this Mac. We accepted the substitution on a disposable copy, changed the wording and read it back. That confirms the type layer survived. The replacement font could still change the layout.

- **Masks.** The Layers panel showed linked white masks on Spring / Title and Exposure 1. Photoshop also reported that both masks were enabled and linked. The test used blank masks. It tells us nothing about painted edges or feathering.
- **Curves.** Photoshop identified the default adjustment as a Curves layer. We did not test a custom curve.
- **Smart Object.** Photoshop recognized the Smart Object and its enabled Gaussian Blur. Its filter ID and 1 px radius matched a blur created directly in Photoshop. We did not change the radius in Photoshop or compare rendered pixels.

[Selected Photoshop readbacks](photoshop.tsv) · [Layers panel showing both masks](masks.png)

To repeat the check, make the four copies above, open each in Photoshop and inspect the Layers panel. In the text copy, replace HELLO with a longer word. Check the font and line breaks before sending a client the file. For the filter, expand the Smart Object and try opening Gaussian Blur again.

We matched the SHA-256 of each input to the layer records above and closed the copies without saving. The Photoshop script read each layer’s name and kind. Here is the text check with logging omitted. Run it only on the disposable text copy.

```js
var layer = app.activeDocument.layers.getByName("HELLO");
var before = layer.textItem.contents;
layer.textItem.contents = "HELLO-EDITED-EMBER25";
var after = layer.textItem.contents;
```

### Recheck the filter and masks

Use copies of the Smart Object and mask examples named `probe-smart.psd` and `probe-mask.psd`. Place both beside [check-layers.jsx](check-layers.jsx) in a new folder. Close the copies before running the script from Photoshop’s File → Scripts → Browse menu. It reads the two files and creates a temporary Photoshop Smart Object with a 1 px Gaussian Blur as a control. It closes all three without saving and writes [layer-results.tsv](layer-results.tsv). The script leaves an existing results file untouched.
