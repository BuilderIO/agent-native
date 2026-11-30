---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

Send browser analytics events with a cookieless keepalive `fetch` (`credentials: "omit"`) instead of `navigator.sendBeacon`, so visitors' session cookies no longer reach the analytics service and signed-in visitors' events stop failing the CSRF check. Events still deliver while the page hides or unloads. Keepalive analytics bodies share the page's 64 KiB keepalive budget with action calls and application state writes, behind actions; a payload that does not fit goes without keepalive. Browsers without keepalive `fetch` fall back to `sendBeacon`.
