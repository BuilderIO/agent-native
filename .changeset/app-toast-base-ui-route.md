---
"@agent-native/toolkit": patch
---

Toasts raised by shared Toolkit surfaces (sharing, review comments, settings, organization, integrations, chat history, canvas annotations, save conflicts and write failures) go through one `toast` facade that draws with the Base UI Toaster when the design system opts into `agentKit.controls: "base-ui"` and with Sonner otherwise. The facade covers message, success, error, info, warning, loading and dismiss, with ids, descriptions, durations and actions.
