# Find and Replace Layer Names

Select layers in the Layers panel. Choose **Layer → Find and Replace Layer Names…**, or use the same command in the panel menu. Enter the exact text to find. Leave **Replace with** empty to remove text, such as the trailing space and word in `Badge copy`. The match count and one example update as you type.

## Behavior and checks

Only selected layer and group names change. Matching is literal and case-sensitive. All occurrences change together. OK is unavailable for an empty search, a no-op, or a result containing only whitespace. Switching documents or changing the selection invalidates the operation. Cancel leaves the document untouched. One Undo restores all previous names.

Try two selected layers named `Spring / Button` and `Spring / Label`, with an unselected `Spring / Hero`. Replace `Spring` with `Summer`. Check both names, the untouched third layer, text content, selection, Undo and Redo. Save and reopen the document. Verify a name remains editable through ordinary Rename Layer.

## Source and adaptation

The engine command `layer.replaceNames` accepts `find` and `replace` strings and acts on the selection. The dialog captures the document, revision and selected IDs, then rechecks them on confirmation. Keep the command and form on the same replacement rules. Extend the existing Layer menu, panel menu, command registry and hosted parameter form in the pinned source.

## Verify and undo

Apply the patch on a disposable copy of the installed edition. Test alongside History wipe and Darkroom Layout. Restore the previous edition if a check fails. Removing the mod removes the command and dialog. Names saved in a document are ordinary layer names and remain in the file.

The icon and tests use original artwork and synthetic layer names.

## Tests and artwork

Run `cargo test -p photocraft-engine-core -p photocraft-ui-egui --lib replace_layer_names` on the patched source. The screenshots use an original layered coastal travel poster drawn for this listing. The four selected labels share a season, while the paper layer keeps its original name.
