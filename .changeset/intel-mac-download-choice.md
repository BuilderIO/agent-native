---
"@agent-native/docs": patch
---

Offer an explicit Apple silicon or Intel download choice on the download page, driven by the Mac installers in the release manifest. Intel appears as a download only when the release carries a mac-x64 installer; until then it stays marked coming soon. The page never picks a Mac architecture from the browser user agent, which Safari on Apple silicon reports as Intel.
