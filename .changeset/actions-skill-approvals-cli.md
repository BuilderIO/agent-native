---
"@agent-native/actions": patch
---

The agent skill that `actions init` installs now covers what a Next.js app with Better Auth and an approval flow ran into: a `needsApproval` action can only be approved in the UI through a `verifyApproval` on the registry (which then ignores the CLI's `--approved`), an agent that gets `approval_required` should tell its user where to approve rather than retry, plain GET query values arrive as strings, `init` names the config change without printing the code, and a CLI command that exits 0 with no output is the bin-link bug, with a two-line `runActionCli` runner as the workaround.
