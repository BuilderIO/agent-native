---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

A freshly created chat app passes typecheck again, the chat panel retries a failed model list before showing "Couldn't load models", and fresh installs no longer print a Vite warning about `style-to-js` on first start. The chat page now shows "Couldn't load models" with a retry instead of "Connect agent" when the model list can't be read, and a Builder.io connection made through the pop-up counts as connected. `/_agent-native/builder/status` reads each secret scope once instead of once per key, which cuts its database round trips from 36 to 16. The runtime config notice shows only in dev or to signed-in users, and the public `/ping` probe no longer reports weak secrets. With a custom `getSession`, the built-in login route returns 501 instead of a success that signs no one in. `create` run from npm now says to run `corepack enable` before `pnpm install`.
