# Midjourney and InvokeAI in a blind comparison

On December 28, 2026, one AI judge rated all 12 pictures per app from three rounds without knowing which app made them. The prompt was ‘A red ceramic teapot on blue linen, soft window light, square studio photograph’. Both made 1024 × 1024 images. Midjourney V9 ran online in Fast mode with Standard settings and personalization off. InvokeAI 7.0.1 ran SDXL Base 1.0 on an M4 Mac mini with 16 GB of memory and macOS 26.6.2, with 30 steps, CFG 7.0, euler_a, fixed seeds and no refiner. For edits we replaced ‘red’ with ‘green’. We excluded a second edit because the starting colors differed. This check sets no grade.

**Midjourney gave us a studio photo more consistently. InvokeAI with SDXL Base captured the soft window light more often.** We asked for a red ceramic teapot on blue linen in soft window light. One AI judge scored the pictures blind. All 12 Midjourney pictures looked like square studio photos, compared with 6 from InvokeAI. Average quality scores were 4.25 and 3.17 out of 5. InvokeAI got the soft window light more often, 9 times against 1.

When we asked for green instead, Midjourney’s Remix Strong produced 12 green pots, including one the judge called blue green. InvokeAI’s image-to-image tool at strength 0.75 without a mask produced none. Blue linen appeared in 12 and 10 pictures respectively. Quality averaged 4.17 and 3.25.

The tools work differently. We couldn’t verify which picture each Midjourney edit started from, so we can’t compare how much of the original each kept. This covers one prompt and one model per app. We didn’t try InvokeAI’s canvas for masked edits.
