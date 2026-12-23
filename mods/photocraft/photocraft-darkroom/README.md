# Darkroom Layout

Run `npx an-mod photocraft photocraft-darkroom`. Choose the default install location for a fresh copy. The first launch compiles PhotoCraft with Cargo.

Open an image and choose **Window → Workspace → Darkroom**. The photo fills the window behind floating layers, adjustments and tools. PhotoCraft's web build selects Darkroom on first use. The native app keeps your existing workspace until you switch.

## Source and adaptation

Apply `001-native.patch` to the pinned PhotoCraft revision before `changes.patch`. The CLI prepares this base for a fresh launch. For a manual install, use `npx an-mod install photocraft --desktop-base --no-setup` before adding Darkroom. Use a separate install directory if you already have a stock checkout.

Keep the workspace, canvas and panel changes in `crates/ui-egui`. Only the web startup code in `apps/photocraft-web/src/web.rs` should select the workspace automatically.

## Verify and undo

Open a layered photo, switch to Darkroom, adjust a layer and switch back to Essentials. Check that the edit survives and Undo reverses it. To remove the mod, run `npx an-mod remove photocraft-darkroom` in the managed checkout. This keeps the base recipe.

## Photograph

[Moraine Lake](https://unsplash.com/photos/00VPCxkLBbo) by [Andrew Svk](https://unsplash.com/@andrew_svk), used under the [Unsplash License](https://unsplash.com/license).
