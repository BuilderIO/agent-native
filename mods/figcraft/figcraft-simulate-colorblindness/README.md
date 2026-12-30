# Simulate colorblindness

Open **View > Color vision** beside **Pixel preview**. Choose Protanopia, Deuteranopia, Tritanopia or Achromatopsia to see how colors in the current design may look. If two chart lines blend together, try different stroke patterns or label each line directly. Choose **Normal** to return to the original colors.

## Source and adaptation

Keep the selection in FigCraft’s per-document view state. Use the native menu catalog and view commands for the checkmark and Actions search. Apply the simulation to the canvas texture after conversion to sRGB. Keep the source pixels available to the eyedropper. The color simulations approximate full severity using the linear RGB matrices of Machado, Oliveira and Fernandes (2009). Achromatopsia uses relative luminance.

## Verify and undo

Open a chart with red and green lines and export a PNG. Switch to Deuteranopia, reopen the menu to check the selection, then pan, zoom and edit a layer. Undo the edit and compare the exported PNG with the original. Switching modes should never add an undo step. Disable the mod to remove the submenu.
