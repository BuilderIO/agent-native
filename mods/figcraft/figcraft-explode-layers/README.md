# Explode layers for FigCraft

Select something in a frame and press **Shift+3**. The frame tilts back and its layers spread apart. Hover a layer to see its name. Click to return to the canvas with that layer selected.

If another layer covers your selection, the picked layer and its children stay on top for a moment. A click or key press ends the reveal. The layer order in your file stays the same, and inspecting layers adds nothing to Undo.

With no selection, FigCraft uses the frame at the centre of the canvas or the nearest frame. A page of loose layers works too.

## Install

```bash
npx an-mod@latest figcraft figcraft-explode-layers
```

## Controls

| Action | Input |
|---|---|
| Open or close | Shift+3, View > Explode layers, or search Actions for Explode layers |
| Orbit | Drag or use the arrow keys. Hold Shift for larger keyboard steps |
| Change separation | Scroll, drag Spread, or press `[` or `]` |
| Zoom | Pinch or hold Ctrl or Cmd while scrolling |
| Pan | Middle-drag, right-drag, or hold Space and drag |
| Reset the camera | Press 0, double-click empty canvas, or click Reset |
| Leave with the current selection | Escape or Close |

Turn on reduced motion in FigCraft to skip the springs and the selection reveal.

## Layer grouping

Large frames use up to 48 planes. FigCraft groups deep subtrees and batches extra siblings. The count shows how many planes are visible out of the total number of layers. Masks, boolean operations and groups with their own effects stay together.

Glass and background blur keep a snapshot of what was behind them when you opened the view. While layers are apart, blending against the layers below is approximated with normal transparency.

## Remove

```bash
npx an-mod@latest remove figcraft figcraft-explode-layers
```
