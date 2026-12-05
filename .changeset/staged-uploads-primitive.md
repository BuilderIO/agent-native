---
"@agent-native/core": minor
---

Add staged uploads: `stageUpload` in `@agent-native/core/client/staged-upload` sends a file larger than one request body in chunks under the host's request ceiling, and `readStagedUpload` in `@agent-native/core/staged-upload` reads it back by an owner-bound handle that expires after an hour. Server code can store its own output the same way with `stageServerBytes` and hand out a direct storage link with `getStagedUploadReadUrl`. `@agent-native/core/file-upload` now also exports `hydrateOwnedImageUrl` and its result types.
