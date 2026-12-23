# Compression recipes

Pick a recipe for web images, avatars or social posts, then fine-tune the quality.

## Behavior and checks

Use the menu in either Compress header. Web hero uses AVIF at quality 48, Avatar uses WebP at 80, Social JPG uses progressive MozJPEG at 82, and Retina WebP uses WebP at 90. Tiny PNG reduces the palette to 256 colors and uses OxiPNG. Recipes preserve resize settings. Manual compression settings that no longer match a recipe show Custom.

## Source and adaptation

Apply the patch to the pinned Squoosh source. Keep the recipe menu in Compress/Options and apply each recipe in one update to the chosen side.

## Verify and undo

Open a photo, switch between Avatar and Tiny PNG, and check the output type, size and palette. Change quality on one side and confirm the other side is unchanged. Removing the mod restores the original controls.
