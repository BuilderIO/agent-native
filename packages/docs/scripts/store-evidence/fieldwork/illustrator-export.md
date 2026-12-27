# Illustrator export formats

On December 26, 2026, we read the scripting dictionary and a script included with Adobe Illustrator 2027 for Mac (31.0.1). This was a source check. We did not run an export for this row.

- In Script Editor, open Illustrator’s dictionary and look up the save and export commands. Adobe Illustrator.sdef defines PDF save options (line 2697), PNG24 and PNG8 export options (2857 and 2868) and SVG export options (2884).
- Adobe’s bundled Creative Cloud Libraries extension for Illustrator creates PNG24 options in applications/ILST/jsx/main.jsx at line 37. At line 620 it calls the active document’s exportFile method with ExportType.PNG24.

This establishes format support. It does not establish how closely the exported artwork matches the original.
