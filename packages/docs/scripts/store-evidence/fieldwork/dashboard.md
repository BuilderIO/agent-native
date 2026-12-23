# PostHog public dashboard

On December 20, 2026, we opened the [public example](https://us.posthog.com/embedded/2lMtXLAWsgsUDlPZaUSqQrQJZbOrFw) linked from [PostHog’s sharing guide](https://posthog.com/docs/product-analytics/sharing). The dashboard can change over time. Amplitude’s demo required sign-in.

We used Chromium 153.0.8010.12 and Playwright 1.63.0 on an M5 Pro with 48 GiB RAM running macOS 27.2. Each run used a fresh signed-out context at 1440 × 920, UTC, with HTTP caching and service workers disabled. We excluded a warmup. Other jobs ran concurrently.

- Navigation began at the page’s time origin and ended one animation frame after the visible daily active users canvas reported a completed paint. Each 694 × 388 canvas contained 4,468 colored pixels.
- Moving the pointer from December 7 to December 8 changed Pageview from 0 to 1. We timed the mouse event through two consecutive frames showing the expected tooltip. This measures inspecting an existing value. The query stayed unchanged.

| Task in milliseconds |  Run 1 |  Run 2 |  Run 3 |  Run 4 | Run 5 |  Run 6 |
| -------------------- | -----: | -----: | -----: | -----: | ----: | -----: |
| Open chart           | 1281.8 | 1338.1 | 1307.4 | 1287.8 |  1319 | 1286.8 |
| Inspect next day     |   20.8 |   28.7 |   19.6 |   26.1 |    30 |   31.1 |

## Inspecting a chart already in view

On December 20, 2026, we found a separate [public Amplitude chart](https://app.amplitude.com/analytics/share/1117935ea5cd43948d81000491fc48f4) and compared its tooltip with the [PostHog example](https://us.posthog.com/embedded/2lMtXLAWsgsUDlPZaUSqQrQJZbOrFw). Amplitude used Highcharts 11.4.9 and lightning build 6aff515a. PostHog served exporter-2WSZRQP7 for pairs 1, 2 and 5, and exporter-JFRJYKR5 for pairs 3, 4 and 6.

We ran six alternating pairs after warmup on a shared M4 Max with macOS 27.2 and Chromium 159.0.8154.6 at 1440 × 960. Each chart was in view with the first tooltip visible. We moved from Digital Content to Wellness in Amplitude and December 8 to December 10 in PostHog. Timing included the pointer move and two frames after the new label and number appeared. We then moved outside the plot and waited two frames after the tooltip disappeared.

The charts and data differ. The numbers describe pointer interactions on these dashboards only. Loading and query execution were outside the timers. Host counters recorded 24 swap-ins across the six pairs including setup, with no new swapouts. Those counters cannot isolate the timed actions.

| Interaction, ms   |    1 |     2 |     3 |    4 |     5 |     6 |
| ----------------- | ---: | ----: | ----: | ---: | ----: | ----: |
| Amplitude switch  | 95.6 | 100.1 | 100.3 |  117 | 113.5 | 125.9 |
| PostHog switch    | 40.8 |  45.2 |  46.8 | 44.3 |  48.3 |  46.6 |
| Amplitude dismiss | 62.9 |  66.1 |    66 |   66 |    66 |  55.9 |
| PostHog dismiss   | 37.6 |  46.2 |  49.6 | 49.6 |  49.5 |  49.4 |
