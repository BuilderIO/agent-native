# Midjourney and ComfyUI

December 27, 2026

We compared Midjourney’s website on the Basic monthly plan (V7, Fast mode, square, Standard, default style, personalization off) with ComfyUI 0.50.0 and Stability AI’s SDXL Base 1.0 on a Mac with an M4, 16 GB of memory and macOS 26.7. ComfyUI ran on that Mac. Midjourney ran on its own servers, reached over our internet connection. The results don’t carry over to other computers or connections, and they say nothing about picture quality.

Each job was one timed request that made four images. We ran three jobs three times each, so each app made 36 images in nine requests. Time waiting in a queue counts. Writing prompts, choosing Remix, painting the mask and loading the graph happened before the clock started, so these aren’t counts of equal setup or total clicks. Each job has one timed action in both apps.

- **Make four new images.** Prompt: “A red ceramic teapot on blue linen, soft window light, square studio photograph”. ComfyUI used 20 Euler steps, a normal schedule, CFG 5 and four seeds.
- **Change part of an image.** Midjourney used Remix Strong with the prompt “A green ceramic teapot on blue linen, soft window light, square studio photograph”. ComfyUI repainted a hand-drawn mask over the pot on one red image (20 steps, CFG 6, full strength).
- **Make subtle variations.** Midjourney used Vary Subtle on the first green image. ComfyUI ran 6 steps at strength 0.30 on its first green image.

Start: for Midjourney, the first visible response to Return (the prompt clears) or the click mark on Vary Subtle, in a screen recording. For ComfyUI, pressing Run, with timestamped screenshots. Finish: the first recorded view of all four finished images with the progress mark gone.

In Midjourney’s second edit, the four final images showed in the side strip and the progress mark cleared 22.551 seconds after the start. The full grid was only seen after closing the detail view, 31.841 seconds after the start. We used 22.551. The median with the later time would be 25.936 instead of 23.632.

ComfyUI’s second edit was run again with the same seeds, because the last screenshot of the first try still showed one job running. A color edit without a mask, tried in practice, never turned the pot green, so we fixed the mask method before timing. Practice times don’t count. In one of the ComfyUI rounds of new images, one of the four pots came out blue.

Seconds in round order

| App        | Task                    | Times                  |
| ---------- | ----------------------- | ---------------------- |
| Midjourney | Make four new images    | 41.391, 24.891, 23.760 |
| Midjourney | Change part of an image | 25.936, 22.551, 23.632 |
| Midjourney | Make subtle variations  | 14.124, 21.690, 15.200 |
| ComfyUI    | Make four new images    | 451.2, 467.5, 478.6    |
| ComfyUI    | Change part of an image | 473.4, 496.5, 501.7    |
| ComfyUI    | Make subtle variations  | 219.5, 203.1, 209.4    |

## InvokeAI on the same page

InvokeAI wasn’t timed against Midjourney. Its times come from the [separate InvokeAI and ComfyUI test](../invokeai-comfyui/README.md), and the two tests’ times are never combined. Only the grade is linked, through ComfyUI, which ran in both: InvokeAI’s score in that test, divided by ComfyUI’s score in that test, times ComfyUI’s score here (99.9 ÷ 94.5 × 5.7 = 6.0). This assumes InvokeAI and ComfyUI would differ by as much on these jobs, which we didn’t measure.
