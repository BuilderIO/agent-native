# Web interface screenshots

The table below covers the public web apps on December 20, 2026, in signed-out Chromium 152 tabs on macOS. The screenshots use fictional content or empty file inputs. No files were uploaded, no prompt was sent and no export was attempted. None of these images supplies a performance or compatibility score.

The three apps in the table did not display release numbers. The last column identifies a JavaScript asset loaded during each session.

| Interface                                                                                             | How to reproduce the view                                                                                                                                                                       | Asset                  |
| ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| [CapCut](https://www.capcut.com/editor) · [PNG](../../public/store-preview/interfaces/web-capcut.png) | Dismiss the introduction. Under Text, add a heading and type “Mint blooms.” Open Basic, set the size to 10 and select the light green fill. The three-second title is the only clip.            | `editor.87548950fd.js` |
| [TinyPNG](https://tinypng.com/) · [PNG](../../public/store-preview/interfaces/web-tinypng.png)        | Turn on automatic conversion under the drop zone. Select WebP and AVIF. Leave the file input empty.                                                                                             | `2e84ce6xa9fcj.js`     |
| [Manus](https://manus.im/) · [PNG](../../public/store-preview/interfaces/web-manus-slides.png)        | Choose Create slides. Draft a weekly sales report for a fictional bike shop comparing 280 orders with 240 the previous week. Keep the 8 to 12 slide setting and leave the template picker open. | `0cz1d0mv5g_q7.js`     |

## Amplitude

On December 20, 2026, we opened the [public e-commerce dashboard](https://app.amplitude.com/analytics/share/1117935ea5cd43948d81000491fc48f4) signed out in Chromium 159.0.8154.6 at 1440 × 900 on macOS. Scroll to the purchased categories chart and the average cart value table. The [full screenshot](../../public/store-preview/interfaces/web-amplitude.png) includes an empty neighboring chart. The dashboard uses rolling dates, so the values can change. The page loaded `v0-main-Bra3q8sE.js` and Highcharts 11.4.9.

## Google Calendar

On December 20, 2026 we opened the [public U.S. holiday calendar](https://calendar.google.com/calendar/embed?src=en.usa%23holiday%40group.v.calendar.google.com&ctz=America%2FLos_Angeles&hl=en&mode=MONTH&dates=20261101%2F20261201) signed out in Chromium 159.0.8154.6 at 1440 × 900. Select Thanksgiving Day in the November 2026 month view to reproduce the [screenshot](../../public/store-preview/interfaces/web-google-calendar.png). This is the read-only embed used in the [holiday navigation comparison](fieldwork/comms/README.md#holiday-calendar-navigation). We captured it separately without accessing a personal calendar.
