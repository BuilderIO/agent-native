# Finding a line and copying command output on Mac

December 21, 2026 · M2 Pro · macOS 26.5.2 · signed Warp Stable 0.2026.12.16.08.18.00 and Ghostty 1.4.0 (18457). Both windows measured 1,024 × 768 points.

Times in milliseconds from first scripted input to a verified result, using a monotonic clock. Each column is a pair, with Ghostty first on even rounds and Warp first on odd rounds. No increase in paging or swap, memory pressure normal and no thermal warnings.

| Workflow | App     |       2 |       3 |       4 |       5 |   Median |
| -------- | ------- | ------: | ------: | ------: | ------: | -------: |
| Find     | Warp    | 326.873 | 325.358 | 314.895 | 346.012 | 326.1155 |
| Find     | Ghostty | 322.221 | 321.277 | 322.286 | 318.256 |  321.749 |
| Copy     | Warp    | 122.637 | 122.357 | 128.824 |  123.52 | 123.0785 |
| Copy     | Ghostty | 180.524 |  166.05 | 168.607 |  169.62 | 169.1135 |

## Find a unique line above 240 filler lines

Press Command-F, wait 160 ms, press Command-A, type eight characters at 7 ms intervals, wait 50 ms, then press Return. Stop at the first sampled frame showing the confirmed highlighted line. During setup Warp displayed a match count before revealing the line. We used Return in both terminals. The median gap was too small to distinguish from capture timing.

## Copy an earlier command’s output

Print three lines, then run a separate echo command. In Warp, select the earlier block with a click and press Command-Option-Shift-C. In Ghostty with shell integration, Command-triple-click the output and press Command-C. Stop on reading the changed clipboard. Allow a single final newline difference. All eight reads matched exactly without a prompt, escape codes or a final newline.

Both workflows exclude pointer travel and human reaction. We allowed 12 ms per mouse event and 80 ms for the selection to settle. Ghostty’s four extra mouse events account for 48 ms of scripted input, enough to explain the entire 46 ms gap. These results do not establish a faster terminal or clipboard. We left them out of the speed grade.

## Checks and exclusions

Warmups (0) and both first pairs (1) are excluded. The first Find detector missed the Ghostty highlight, so we adjusted the blue-channel threshold from 130 to 165. A stale selection affected the first Copy pair. We added a neutral click before preparing both terminals. An unsuccessful setup command during typing calibration was untimed.

For context, these are the **same trials** starting at the final shortcut. They exclude most scripted input. They do not add observations.

| From last shortcut         | App     |      2 |      3 |      4 |      5 |
| -------------------------- | ------- | -----: | -----: | -----: | -----: |
| Return to highlight        | Warp    | 35.462 | 35.113 | 26.546 | 56.476 |
| Return to highlight        | Ghostty | 29.465 | 31.976 | 26.821 | 30.197 |
| Copy shortcut to clipboard | Warp    | 11.611 | 12.508 | 14.187 | 13.412 |
| Copy shortcut to clipboard | Ghostty | 15.784 |  4.811 |  6.812 |  7.683 |

The [earlier single-app launch experiment](README.md#individual-local-timings-on-december-19) remains separate.
