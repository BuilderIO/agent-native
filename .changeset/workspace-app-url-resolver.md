---
"@agent-native/core": patch
"@agent-native/toolkit": patch
"@agent-native/dispatch": patch
---

Workspace app links now resolve correctly on every deploy shape. The registry `url` is always the app's own address (never a Dispatch page), and one resolver (`@agent-native/core/shared/workspace-links`) builds app, MCP and Dispatch links from it. On a hosted workspace, Settings › Apps › Browse apps and the org switcher open the right page instead of `/dispatch/apps/dispatch/apps`, and org switcher app links open the app directly.
