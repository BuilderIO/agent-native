# A ticket designed with AI

December 2026. We used GPT Astra to draw a fictional mobile train ticket as [one SVG](pass.svg). The design brief below describes the task. All three editors received the identical file. The design was generated separately.

> Design a mobile rail ticket from Portland to Seattle with departure and arrival times, a seat number, a dashed divider and a Show ticket button. Use editable text.

In FigCraft and OpenPencil we imported and exported the SVG twice in opposite orders. Both runs produced the same changed pixel counts. Compare the exported files themselves. The source contains 11 text elements. [FigCraft](FigCraft-pass.svg) exported 0 and drew the lettering as paths. [OpenPencil](OpenPencil-pass.svg) exported 11 but turned the dashed divider into a solid line. This checks the exported SVG, not text editing in either app before export. Rendering and fonts can change how the letters look.

Use the builds and offline setup in [the SVG test](../svg/README.md). Run npm install in this folder, then npx playwright-core install chromium and node run.cjs /path/to/figcraft-web-dist to reproduce the exports. Run node shots.cjs to render the five files in Chromium. [Recorded results](results.json).


## Figma export options

On the same Mac, place [the ticket](pass.svg) in a blank Figma Design file at its original size. Select the full ticket and export it as SVG. The [default export](Figma-pass.svg) turned the letters into paths. In SVG export settings, clear **Outline text** and export again. [This version](Figma-text.svg) contains 11 text elements. The font changed from Arial to Inter. If the recipient needs to change a name or time, send them the second version and check that they have the font.

Compare text counts in the files with `grep -o '<text ' FILE.svg | wc -l`. The illustrations show the default exports. The Figma runs used the signed-in web editor in December 2026. We did not time these manual steps.

[Default SVG settings](Figma-settings-default.png) · [Outline text disabled](Figma-settings-text.png) · [Recorded labels and fonts](labels.json)

Run `python3 verify.py` to check that all eleven strings match the original in the second Figma export. In a [separate FigCraft test](../figcraft/editing/README.md), disabling outlines kept a native label editable. We did not repeat that setting with this imported ticket.
