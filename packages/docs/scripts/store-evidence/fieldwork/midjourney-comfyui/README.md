# Midjourney and ComfyUI

December 27, 2026

We compared Midjourney’s website on the Basic monthly plan (V7, Fast mode, square, Standard, default style, personalization off) with ComfyUI 0.50.0 and Stability AI’s SDXL Base 1.0 on a Mac with an M4, 16 GB of memory and macOS 26.7. ComfyUI ran on that Mac. Midjourney ran on its own servers, reached over our internet connection. The results don’t carry over to other computers or connections, and they say nothing about picture quality.

Each job was one timed request that made four images. We ran three jobs three times each, so each app made 36 images in nine requests. Time waiting in a queue counts. Writing prompts, choosing Remix, painting the mask and loading the graph happened before the clock started, so these aren’t counts of equal setup or total clicks. Each job has one timed action in both apps.

- **Make four new images.** Prompt: “A red ceramic teapot on blue linen, soft window light, square studio photograph”. ComfyUI used 20 Euler steps, a normal schedule, CFG 5 and four seeds.
- **Change part of an image.** Midjourney used Remix Strong with the prompt “A green ceramic teapot on blue linen, soft window light, square studio photograph”. ComfyUI repainted a hand-drawn mask over the pot on one red image (20 steps, CFG 6, full strength).
- **Make subtle variations.** Midjourney used Vary Subtle on the first green image. ComfyUI ran 6 steps at strength 0.30 on its first green image.

Start: ComfyUI and InvokeAI times start as the button is pressed. Midjourney times start when its screen first responds, which was no more than 1.4 seconds after the press. Midjourney’s first response is the prompt clearing after Return, or the click mark on Vary Subtle, in a screen recording. ComfyUI’s button is Run, timed with timestamped screenshots, and InvokeAI’s is Invoke. Finish: the first recorded view of all four finished images with the progress mark gone.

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

## InvokeAI, same Mac, same day

InvokeAI 7.0.1 then ran the same three jobs on the same Mac, with the same model file, prompts, seeds, sizes and step counts. It is compared with the ComfyUI runs above, so all three apps are on one scale. Each job was one press of Invoke, and the clock ran from that press until all four finished pictures were showing and nothing was still working, checked every 150 milliseconds. ComfyUI was checked with a screenshot about every 2 seconds.

- The two apps didn’t take turns. ComfyUI did all its runs first (5:28 to 6:53 p.m.), InvokeAI afterwards (7:56 to 8:44 p.m.).
- InvokeAI used torch 2.7.1 and ComfyUI torch 2.16.0. InvokeAI spaces its Euler steps its own way, so the pictures differ.
- InvokeAI’s negative prompt was a single space, where ComfyUI’s was empty.
- The two apps repaint a masked area in their own ways. Both used the same source picture and mask.

| App      | Task                    | Times                     |
| -------- | ----------------------- | ------------------------- |
| InvokeAI | Make four new images    | 381.942, 391.464, 389.795 |
| InvokeAI | Change part of an image | 402.555, 395.826, 388.953 |
| InvokeAI | Make subtle variations  | 156.376, 135.184, 136.148 |
