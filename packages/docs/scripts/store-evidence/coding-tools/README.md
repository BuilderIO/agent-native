# OpenCode and T3 Code startup pilot

December 20, 2026 · Apple M4 Max · macOS 27.2 arm64 · Node 26.13.0

How soon does each local web server deliver its first script? How soon does a pairing page show content when the server is already running? These are separate tests. Neither reaches a coding prompt, runs a model or assesses the quality of its work.

| Median in milliseconds (range)                | [OpenCode 2.6.6](https://github.com/anomalyco/opencode/releases/tag/v2.6.6) | [T3 Code 0.1.17](https://github.com/pingdotgg/t3code/releases/tag/v0.1.17) |
| --------------------------------------------- | --------------------------------------------------------------------------: | -------------------------------------------------------------------------: |
| Fresh profile through first script            |                                                               259 (212–504) |                                                      1,179.5 (1,134–1,487) |
| Restart through first script                  |                                                               115 (112–176) |                                                            564.5 (512–679) |
| Reload pairing page to first contentful paint |                                                               360 (324–368) |                                                              402 (388–440) |

Each cell has six observations. OpenCode served its first script earlier in all six paired rounds for each startup condition. In the separate browser test the two median reload times differed by 42 ms. These results describe one Mac under the conditions below. Do not add the reload time to either startup time.

[Launch trials](runs.csv) · [Reload trials](browser.csv) · [Summary](summary.json) · [Official assets and checksums](releases.json)

## Launches

The primary run followed exploratory launches. Each round used two fresh profiles, identical one-commit Git projects and a new loopback port for each launch. We alternated the leading product by round, tested one product at a time, then restarted each with its existing profile. OS caches stayed in place. A fresh profile is different from the first launch after installation.

Timing began before spawning the sandbox wrapper. The harness waited for an HTTP 200 HTML document and then fetched the first external script with identity encoding. It retried connection errors and HTTP 503 after 20 ms. T3 Code returned temporary 503s on all 12 launches. The timer stopped after receiving the entire script. The script can have dependencies. We did not time JavaScript execution, rendering or interaction in this test.

The sandbox restricted network access to loopback, and the isolated environment contained no provider credentials. OpenCode model fetching, automatic updates and default plugins were disabled by environment flags. Bundled features and initialization can differ.

A [separate replication](replication.csv) after downloading both releases again gave fresh-profile medians of 252 and 1,169.5 ms and restart medians of 121 and 522 ms for OpenCode and T3 Code, respectively. That run includes the first launch after extraction at 1,940 and 2,519 ms. These times don’t establish how long the first launch takes on a Mac with download checks enabled. We kept its [summary](replication.json) separate.

## Reproduce

On Apple silicon macOS with Git, Node 26, zsh and sandbox-exec, copy this folder to a fresh disposable directory. The scripts are stored as text. The following commands restore their names, download both CLI releases, check their pinned SHA-256 digests, then run 24 launches. Keep the temporary directory private.

```sh
for file in *.txt; do cp "$file" "${file%.txt}"; done
mv browser.csv recorded-browser.csv
zsh reproduce.sh
```

The new run replaces runs.csv and summary.json in the disposable copy. To recompute the published summary without launching any servers, use a fresh copy and run `cp summarize.ts.txt summarize.ts && node summarize.ts`. CSV product codes are oc (OpenCode) and tc (T3 Code).

## Separate browser test

After the launch test, run `node browser-servers.ts` from the same disposable directory. The loopback proxies restrict outside requests via a content security policy and shut down after 135 seconds or Ctrl+C. Open two fresh private Chromium tabs at 1280 × 800, one at `http://127.0.0.1:49329/` for OpenCode and one at `http://127.0.0.1:49331/` for T3 Code. Stay on the pairing pages.

After one initial visit per app, alternate the leading product for six rounds. Reload one tab at a time using `location.reload()`, leaving the cache enabled. Evaluate the contents of browser-measure.js about 1.6 seconds later. Verify that the navigation time origin changed. Record the other fields with the app and round in a new browser.csv using the original column order. Run `node summarize.ts` to include those measurements.

First contentful paint can precede a usable form. Both apps had a visible enabled input at the sampling point. The decoded byte count includes some cached resources and excludes the navigation body, fetch and XHR. It does not measure network traffic.
