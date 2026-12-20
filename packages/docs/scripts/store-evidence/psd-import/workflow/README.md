# From PSD to edited PNG

We opened the same [11-layer mountain file](../README.md#a-larger-file), inverted its top Details layer and exported a full-resolution PNG. Here the inversion remains in the output. Each result is one continuous timer. It is not a sum of the separate task medians.

- Photoshop 28.1.0. [Script](finish.jsx) from app.open through PNG saveAs returning. The script checks the active layer name before editing.
- PhotoCraft 0.24.6 in Chromium. [Script](finish.mjs) from the file-input change event through the download being saved. The script confirms an image pixel changed before issuing Quick Export via the command palette. This includes browser UI automation, unlike the native script. We excluded app launches, document selection and human typing time.

Same Mac, same source image, one warm-up then five measured trials per editor. System caches remained in place. The times describe these paths under the conditions of the run. The application, automation and encoding differences all contribute. We did not measure the cost of the rendering engine alone.

[Native trials](desktop.tsv) · [Browser trials](web.jsonl) · [Medians, range and pixel comparison](summary.json)

To reproduce, create the large PSD as described one level up. In a clean run directory with no output images or logs, run finish.jsx from Photoshop. In the parent directory run `node workflow/finish.mjs --photocraft /path/to/web-release` with the same browser environment. From this folder run `python3 result.py` to verify PNG dimensions, check that all exports within one editor have the same decoded RGB pixels, and compare the two editors’ outputs.
