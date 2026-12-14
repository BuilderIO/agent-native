---
"@agent-native/toolkit": patch
---

`@agent-native/toolkit/markdown-splice` now writes spaces a document changed within one line, such as the two spaces left where a word was deleted. It still keeps the file's own line wrapping, which was all it compared before, so a change of spacing alone no longer read as no change.
