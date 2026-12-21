---
"@agent-native/dispatch": patch
"@agent-native/core": patch
---

Return the images an app action produces, such as Clips recording frames, from Dispatch's `call_app_action` as real image blocks. They used to arrive as base64 text inside one text block, so Claude Desktop and other connector clients could not see the screen. The `an` skill now names `get-recording-frames` for looking at a recording.
