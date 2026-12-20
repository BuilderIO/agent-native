# PostHog public dashboard

On December 20, 2026, we opened the [public example](https://us.posthog.com/embedded/2lMtXLAWsgsUDlPZaUSqQrQJZbOrFw) linked from [PostHog’s sharing guide](https://posthog.com/docs/product-analytics/sharing). The dashboard can change over time. Amplitude’s demo required sign-in.

We used Chromium 153.0.8010.12 and Playwright 1.63.0 on an M5 Pro with 48 GiB RAM running macOS 27.2. Each run used a fresh signed-out context at 1440 × 920, UTC, with HTTP caching and service workers disabled. We excluded a warmup. Other jobs ran concurrently.

- Navigation began at the page’s time origin and ended one animation frame after the visible daily active users canvas reported a completed paint. Each 694 × 388 canvas contained 4,468 colored pixels.
- Moving the pointer from December 7 to December 8 changed Pageview from 0 to 1. We timed the mouse event through two consecutive frames showing the expected tooltip. This measures inspecting an existing value. The query stayed unchanged.

| Task in milliseconds |  Run 1 |  Run 2 |  Run 3 |  Run 4 | Run 5 |  Run 6 |
| -------------------- | -----: | -----: | -----: | -----: | ----: | -----: |
| Open chart           | 1281.8 | 1338.1 | 1307.4 | 1287.8 |  1319 | 1286.8 |
| Inspect next day     |   20.8 |   28.7 |   19.6 |   26.1 |    30 |   31.1 |
