---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

Adding a skill from a big GitHub repository no longer times out when the person has a GitHub connection. When a link covers more than 80 files, a public repository is read as one archive download instead of one request per file. When there's no usable archive (a private repository, one over the download cap, or an app without the ZIP reader), it still reads through the connection up to 120 files, and past that asks for a link to one skill's folder. When the connection can't open a repository, the Add skill box says so instead of asking to connect GitHub, and a timed-out import says it took too long, in every language, instead of showing an empty error.
