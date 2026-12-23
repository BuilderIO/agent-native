# Zoom clicks

Select a recording and right-click its clip or a keyframe. Choose **Zoom clicks…**, then select the click log saved alongside the recording.

Use a JSON array of objects with numeric `time`, `x`, and `y` fields, or a CSV with the header `time,x,y`. Times are seconds from the start of the original recording. Coordinates are pixels from its top-left corner. Clips that have been trimmed or retimed use their visible source range.

Rapid clicks share a zoom centered on the first click. Studio Undo removes the entire import in one step. Disabling the mod removes its menu entry. Use Undo or the timeline's keyframe editing tools to remove zooms already saved in a project.
