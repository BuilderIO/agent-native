---
"@agent-native/core": patch
---

Avoid dynamically importing the full recurring-job scheduler when enriching resource trees, using the direct job frontmatter parser and cron description helper instead.
