---
"@agent-native/actions": patch
---

The agent skill that `actions init` installs now tells coding agents what a run on 0.1.6 tripped over: once `actions/context.ts` exists, say that an MCP client needs a key, or on the developer's machine the stdio server as `DEV_USER_ID` from `.env.local`; read the session from `headers` and let only request-less CLI and stdio callers through as the dev user; move `init`'s `actions/hello.ts` to the context's builder instead of making `user` optional; and use `pnpm --silent`, spelled out, with `--token`.
