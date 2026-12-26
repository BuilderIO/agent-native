# InvokeAI and ComfyUI speed test

We timed InvokeAI 7.0.1 and ComfyUI on Dec 25, 2026, on the same Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2). We timed ComfyUI from its maker’s own public code of Dec 16, 2026, which calls itself version 0.49.0, not the modified copy that our Get button installs. Both used the same model file (Juggernaut XL v9), the same prompt, a size of 1024 x 1024 and 20 steps for each new picture. Changing a picture took 12 steps in both. Each app did every job three times, taking turns, and the middle time counts. No job varied by more than 2% between rounds. Each app gets a tenth of a second per job without a deduction.

We started each picture through the app’s own local connection, not by clicking. So this shows how fast each app makes a picture, not how quick its window feels. Midjourney wasn’t in this test, because it makes its pictures on its own servers.

- **First picture after a start:** from the request until the finished picture is on disk, loading the model included. Opening the app isn’t timed.
- **Four more pictures:** four new pictures in a row, until the last file is complete.
- **Change an existing picture:** one new version of a given picture, until the file is complete.

[All 18 counted times in milliseconds](runs.csv), rounded to a hundredth of a second

| Job                         | InvokeAI      | ComfyUI       |
| --------------------------- | ------------- | ------------- |
| First picture after a start | 95.2 seconds  | 108.6 seconds |
| Four more pictures          | 389.4 seconds | 405.4 seconds |
| Change an existing picture  | 63.3 seconds  | 62.9 seconds  |

For each job, we divide an app’s median by the fastest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results.

Scores: InvokeAI A (99.9) and ComfyUI A (94.5). InvokeAI was fastest at the first picture after a start, by about 12%. In the other two jobs the apps were less than 5% apart, so we don’t call either one fastest there. The letters compare these two apps only. On this Mac, each picture still took at least a minute in both.

## Details

- Changing a picture used the same input picture in both.
- The two apps’ pictures aren’t identical, although the settings are. We didn’t grade how good they look.
- InvokeAI always draws small previews while it works, so we turned on the same kind of preview in ComfyUI.
- Before every start we read the whole model file once, so neither app gained from the other having used it.
- Every picture got a new seed, so neither app could reuse an earlier picture. The prompt was the same, and we left each app’s own way of reusing earlier steps switched on. ComfyUI’s log shows that it reused the prompt it had already read. InvokeAI’s records don’t say whether it did.
- InvokeAI’s window was open during the test, while ComfyUI ran without one. We didn’t measure how much that matters.
- Everything else stayed at each app’s own default. InvokeAI ran in its single-user mode, without an account.
