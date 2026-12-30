# Clean cutout

**Apple’s subject detection requires Agent-Native Desktop on macOS 14 or later.** A standalone PhotoCraft build, including one started with `npx an-mod`, uses PhotoCraft’s own cutout.

In PhotoCraft Web, choose **Remove Background** for an editable layer mask or **Select Subject** for a selection. On macOS 14 or later, Agent-Native Desktop processes the picture locally. On Windows, Linux and older versions of macOS, these commands use PhotoCraft’s own cutout. No account or file access is needed.

Keep editing while PhotoCraft finds the subject. Escape cancels when the current tool is idle. If you change the picture, layer or document, the old result is discarded. If Desktop is unavailable or the picture exceeds its limits, PhotoCraft uses its own cutout at the original size. The same applies when Mac detection returns no mask at all, for example a close-up of fur that fills the whole photo: PhotoCraft’s normal cutout runs, so the result is the same as using PhotoCraft without this mod.

## Verify and undo

Try both commands on a photo with a soft edge. Undo once to restore the original and redo to bring the mask or selection back. Start again with a selection active and press Escape. Check that the selection survives. Paint while waiting and check that only the stroke enters history.

The illustration shows how the commands differ. It is not a sample of a processed photo.

## Source

Apply the patch to PhotoCraft 0.24.6 at the revision in the manifest. The Web shell uses the private editor port supplied by the native adapter. Keep the command handlers and the shell together when adapting to another revision. Remove the mod to restore the original commands.
