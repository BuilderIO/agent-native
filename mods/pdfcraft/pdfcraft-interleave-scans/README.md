# Interleave scans

Open **Combine files**, add your front-page scan and your back-page scan, and choose **Order > Interleave scans...** in the Combine toolbar.

Preview the alternating thumbnail strip, toggle **Reverse backs (last page first)** (enabled by default for single-sided duplex feeders), or click **Swap** to flip which stack is treated as fronts. If the two stacks have different page counts, PDFCraft warns you inline before appending any extra pages at the end. Clicking **Interleave** creates a new `Interleaved.pdf` and leaves both source files untouched.

## Source and verification

Apply the patch to the PDFCraft revision in `mod.json`. Open Combine files with two multi-page PDFs (a front stack and a reversed back stack), open **Order > Interleave scans...**, verify the thumbnail preview, toggle Reverse backs and Swap, check the unmatched-count warning with uneven stacks, and confirm **Interleave** opens a new `Interleaved.pdf` in order without modifying either source document.
