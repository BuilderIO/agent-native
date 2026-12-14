---
"@agent-native/toolkit": patch
---

`@agent-native/toolkit/markdown-splice` now writes spaces a document changed within one line, such as the two spaces left where a word was deleted. It still keeps the file's own line wrapping, which was all it compared before, so a change of spacing alone no longer read as no change. Words added to a line stay on it, whatever the new text wraps at. When two blocks read alike, as a heading and a new title with the same words can, each block of the file pairs with the one the new text writes the same way, in files with CRLF line endings too.
