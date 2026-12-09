---
"@agent-native/core": patch
---

Fall back to raw text when HTML extraction fails, search the saved plain-text corpus on text saves, and label fallback files and notices as extracted text, raw HTML, or unavailable links. Markdown mode says when it shows raw HTML, and links and metadata responses keep to those fields when a page parses but has no visible text.
