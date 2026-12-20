# Tile preview

Open **View > Tile Preview** in JS Paint to surround your live canvas with a 3x3 repeating grid of your current bitmap.

Paint directly on the highlighted center tile while the eight surrounding tiles update live so you can spot and fix edge seams immediately. Your underlying canvas dimensions and saved bitmap never change, and pressing **Escape** or toggling **View > Tile Preview** off restores the previous layout and zoom.

## Source and verification

Apply the patch to the JS Paint revision in `mod.json`. Paint a small square or rectangular tile touching its edges, open **View > Tile Preview**, verify all 8 surrounding neighbor tiles render and update live as you paint the center tile, confirm canvas width, height, and pixel data remain unchanged, and verify pressing **Escape** restores the normal workspace cleanly.
