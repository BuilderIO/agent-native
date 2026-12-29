# HyperFrames 0.10.81 and Remotion 4.0.552

December 29, 2026. Both tools rendered the same original 7-second silent product release card ("Beacon Deploy 4.2") independently on Ubuntu 24.04 x86_64 with Node v24.14.0, FFmpeg 6.1.1, system Chromium (`/usr/local/bin/chromium`), and Inter installed locally so neither tool waited on external web fonts.

Each render used matched output settings: 30 fps, H.264, CRF 18, silent MP4, concurrency 2 (`-w 2` for HyperFrames, `--concurrency=2` for Remotion). Every task ran in fixed interleaved order (HyperFrames then Remotion) across three repetitions, timing full cold CLI wall clock from process start to finished MP4 (including CLI startup and per-run bundling rather than prebundled server or cloud pipelines).

- The 7-second 16:9 product card and 9:16 vertical reformat rounds ran on a 16-vCPU Ubuntu 24.04 x86_64 VM (1-minute load 1.77 to 2.80).
- The 8-second timing edit rounds were re-rendered and remeasured on an 8-vCPU Ubuntu 24.04 x86_64 VM (1-minute load 5.98 to 8.54) after fixing a stagger bug in `projects/hyperframes/timing-8s/index.html` (`#card-2` at `metrics+=0.50`, `#card-3` at `metrics+=1.00`) and verifying frame-for-frame card onset parity in both rendered MP4s (`card-1`: frame 79, `card-2`: frame 94, `card-3`: frame 109).

[Run data](runs.csv) records wall-clock milliseconds, host vCPU count, 1-minute load before each run, output dimensions, frame rate, frame count, duration, and file size for all 18 timed renders. Timings are reported ungraded on the guide page.

## Reproducible source projects

Both complete runnable projects live under [`projects/`](projects/):

- `projects/hyperframes/card/index.html` (220 lines): Base 7-second 16:9 product card with responsive `@media (max-aspect-ratio: 1/1)` rules and `data-composition-variables`.
- `projects/hyperframes/timing-8s/index.html`: 8-second timing edit (`metrics` at `2.6`, `#card-2` at `metrics+=0.50`, `#card-3` at `metrics+=1.00`, `rollout` at `metrics+=1.5`).
- `projects/hyperframes/vertical/index.html`: 7-second 9:16 vertical cut (`720x1280`).
- `projects/remotion/src/{index.ts,Root.tsx,ReleaseCard.tsx}` (358 lines total): Typed React + Zod project registering `ReleaseCard`, `ReleaseCardTiming8s`, and `ReleaseCardVertical`.

## Tasks rendered

1. **Render 16:9 product card (7 s, 1280x720, 210 frames):** Original Beacon Deploy 4.2 release card with version pill, headline, divider sweep, three staggered metric cards, and an animated rollout progress bar with stage checkpoints.
2. **Render timing edit (8 s, 1280x720, 240 frames):** Held the headline 1.0 s longer before showing metrics, widened the metric stagger from 0.25 s to 0.50 s (`frames 79, 94, 109` in both renders), and shifted the rollout anchor from `metrics+=1.0` to `metrics+=1.5` (`rolloutOffsetSec: 1.0 -> 1.5`).
3. **Render 9:16 vertical reformat (7 s, 720x1280, 210 frames):** Stacked the three metric cards into a single column with enlarged mobile typography and bottom-docked rollout strip.

We also rendered the copy and metric update (`v4.3`, `Instant global rollbacks`, `Traffic shifts back automatically when error rates spike.`, `24 ms`, `Down from 38 ms in v4.2`) in both tools via CLI inputs (`--variables` with `--strict-variables` in HyperFrames, Zod-validated `--props` in Remotion) and captured both live Studio interfaces (`hf-studio.mp4` from `hyperframes preview`, `remotion-studio.mp4` from `remotion studio`) at `1280x800`.

## Package, Studio and CLI checks (December 29, 2026)

- HyperFrames `0.10.81` monorepo packages verified on GitHub (`heygen-com/hyperframes/tree/main/packages`): includes `packages/player` (`@hyperframes/player`), `packages/aws-lambda` (`@hyperframes/aws-lambda`), and `packages/gcp-cloud-run` (`@hyperframes/gcp-cloud-run`).
- HyperFrames multi-composition check: placing `vertical.html` alongside `index.html` in one root folder lets `hyperframes render <dir> -c vertical.html` output `720x1280` when `--strict` is omitted, while `hyperframes lint` raises `multiple_root_compositions` unless the extra file lives in a subfolder or separate directory.
- Remotion `4.0.552` Studio interactivity verified via `https://www.remotion.dev/docs/studio/interactivity`: supports direct visual drag, resize, rotation, keyframe dragging and inline text edits on supported interactive components, writing changes back to source, while custom prop-driven components edit via the right-hand Schema sidebar.

## Primary-source license and pricing check (December 29, 2026)

- HyperFrames license: https://github.com/heygen-com/hyperframes/blob/main/LICENSE (Apache 2.0)
- HyperFrames Studio pricing: https://hyperframes.studio/pricing (Free $0 / 5,000 one-time credits / 3 cloud exports per month / unlimited local exports; Pro $25/mo / 25,000 credits per month; Max $59/mo / 60,000 credits per month)
- Remotion license: https://github.com/remotion-dev/remotion/blob/main/LICENSE.md
- Remotion pricing (tested 4.0.552): https://www.remotion.dev/docs/license/pricing (Company headcount drives licensing: Free License for individuals, non-profits, evaluators, and for-profit companies up to 3 employees; Company License required at 4+ company headcount: Creators $25/mo per seat, Automators $0.01/render with $100/mo minimum, Enterprise from $500/mo)
- Remotion 5.0 changes (upcoming upon upgrading to 5.0): https://www.remotion.dev/docs/license/5-0-changes (explicitly counts contractors, freelancers and founders toward the 4-person headcount threshold, and requires usage reporting for Automators)

## Remotion development

[Remotion source](https://github.com/remotion-dev/remotion). Applied the [activity rules](../../activity/README.md) from June 29 through December 27, 2026 UTC. Counted 2,528 qualifying code changes across all 26 weeks (score 100), with 4,023 pull requests opened and 3,418 merged in the same window. The graphs measure activity, not stability.

## Remotion user feedback

Searched Hacker News comments by date for exact substring `remotion` from January 1 to December 29, 2026 (89 distinct matching comments). Excluded questions, resumes/job posts, bare links, and secondhand mentions; 23 comments expressed a firsthand opinion of using Remotion. This sample represents one developer forum. Quotes in the article illustrate specific strengths and frustrations and are counted within this sample.

- Positive (15): [50590636](https://news.ycombinator.com/item?id=50590636), [50369392](https://news.ycombinator.com/item?id=50369392), [50369261](https://news.ycombinator.com/item?id=50369261), [50329141](https://news.ycombinator.com/item?id=50329141), [50196737](https://news.ycombinator.com/item?id=50196737), [50131485](https://news.ycombinator.com/item?id=50131485), [49837326](https://news.ycombinator.com/item?id=49837326), [49260627](https://news.ycombinator.com/item?id=49260627), [48940484](https://news.ycombinator.com/item?id=48940484), [48871804](https://news.ycombinator.com/item?id=48871804), [48810576](https://news.ycombinator.com/item?id=48810576), [48453561](https://news.ycombinator.com/item?id=48453561), [47304910](https://news.ycombinator.com/item?id=47304910), [47082685](https://news.ycombinator.com/item?id=47082685), [46457051](https://news.ycombinator.com/item?id=46457051)
- Mixed (4): [47851736](https://news.ycombinator.com/item?id=47851736), [47485960](https://news.ycombinator.com/item?id=47485960), [47473885](https://news.ycombinator.com/item?id=47473885), [47157518](https://news.ycombinator.com/item?id=47157518)
- Negative (4): [50302553](https://news.ycombinator.com/item?id=50302553), [47566261](https://news.ycombinator.com/item?id=47566261), [47176428](https://news.ycombinator.com/item?id=47176428), [46855764](https://news.ycombinator.com/item?id=46855764)
