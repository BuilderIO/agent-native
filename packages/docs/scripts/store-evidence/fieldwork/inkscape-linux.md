# Inkscape on Linux

We checked Inkscape 1.4.3 on Ubuntu on December 26, 2026. These observations cover the Linux app. We used the editor unless a step below says it ran on the command line.

## Drawing

- Dragging one node changed the curve on both sides. The result was still an editable path.
- Union and Difference each gave one editable path on the command line.
- We drew a linear gradient and moved an end stop. The file kept both stops. The Mesh tool added a mesh to a circle and the saved file kept it. We didn’t check the mesh in other programs.
- In Trace Bitmap, Brightness steps gave three gray shapes. We changed the color of one on the command line. We didn’t check color tracing.
- The toolbox offered 3D Box. We also found extensions to extrude between paths and draw polyhedra. We didn’t run them or find a way to light a finished drawing as a 3D object.

## Pages and text

- Two pages survived saving and reopening. Exporting just the second page to PDF on the command line gave one page with only its rectangle.
- We changed a label and saved it as SVG. In Selectors and CSS we gave two headings the same class and changed both sizes together. We found no named style in the text panel.

## Exchange and print

- Open listed Adobe Illustrator 9.0 and later. We checked two files separately below. Save As offered no .ai option.
- The Export panel listed PNG, JPEG, PDF, SVG, TIFF and WebP. The exported PDF kept a font and shapes. Reopening it from the command line gave two paths and text.
- Normal PDF export offered PDF 1.4 and 1.5. The separate Scribus CMYK PDF extension lists PDF/X-1a and PDF/X-3 in its settings. Scribus wasn’t installed, so we didn’t make a PDF/X file.
- We found no menu command to preview individual inks, share a link for comments or draw from a prompt.

## Opening Illustrator files

On December 26, 2026, we opened two National Park Service maps in Inkscape 1.4.3 on Ubuntu. This check is separate from the 12 files tried in Inkscape 1.2.2. We used the PDF import window’s defaults, including internal import, all pages, no clipping, “Draw missing fonts”, mesh precision 2.0, embedded images and imported pages.

- Yosemite (YOSE_ParkMap.ai) showed only Adobe’s notice that the file was saved without PDF content. Ghostscript and Poppler showed the same notice. The map itself did not appear.
- Denali (DENAmap2.ai) looked like the Illustrator reference. Roads, trails, rivers, symbols and labels were visible. Named layers survived, and we could select the highway as a path. Frutiger LT Std was missing. The Denali Visitor Center label became a path with 211 nodes, and the exported SVG contained no text objects.

We didn’t test with the missing font installed, other font settings, multiple artboards, saving and reopening the maps, or other operating systems.
