---
"@agent-native/toolkit": minor
---

Add `@agent-native/toolkit/markdown-splice`, which writes an edited document back to its Markdown file so the file changes only where the document did. Unchanged blocks keep their original bytes in any formatting, a changed paragraph changes only the words that differ, frontmatter keys are edited in place with comments and quoting kept, and raw HTML, math and MDX syntax are never rewritten. A change it can't make exactly is refused with a reason instead of written loosely.
