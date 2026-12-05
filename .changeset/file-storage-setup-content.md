---
"@agent-native/toolkit": minor
"@agent-native/core": patch
---

File storage setup: `FileStorageSetupContent` is the connect-storage prompt without a popover around it, for a toast or any other surface. `FileStorageSetupPopover` renders it when the design system opts into Base UI AgentKit controls, with "Set up storage" (the new `onboarding.fileStorage.setUp` message) before the primary Connect Builder.io button. Every other app keeps the existing popover, button order and copy.
