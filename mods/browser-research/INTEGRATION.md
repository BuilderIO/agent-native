# Desktop and Native Host Integration Contract

This document defines the exact integration boundary between `mods/browser-research` and Agent-Native Desktop / `agent-native/browser-research-host`.

## Extension Identities

| Target                              | Identifier                         | Native Host Manifest Field                                                    |
| ----------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------- |
| Zen / Firefox                       | `research@agent-native.com`        | `"allowed_extensions": ["research@agent-native.com"]`                         |
| Brave / Chromium (default unpacked) | `gaocknboandaoednndglmedoojbmkobm` | `"allowed_origins": ["chrome-extension://gaocknboandaoednndglmedoojbmkobm/"]` |

Native messaging host name: `com.agent_native.research`

### Chromium Extension ID Plan

- `src/shared/identity.ts` exports `CHROMIUM_EXTENSION_PUBLIC_KEY` (an RSA-2048 SPKI DER base64 public key) and `CHROMIUM_EXTENSION_ID` (`gaocknboandaoednndglmedoojbmkobm`), derived via Chromium's standard rule: SHA-256 of the raw SPKI DER bytes -> first 16 bytes -> hex nibbles mapped to `a..p`.
- No signing private key is stored in the repository (same pattern as `agent-native/chrome/installation.ts`).
- `dist/chromium/manifest.json` embeds `"key": CHROMIUM_EXTENSION_PUBLIC_KEY` so unpacked loads in Brave/Chromium always receive the deterministic ID `gaocknboandaoednndglmedoojbmkobm` across machines and paths.
- For a future Chrome Web Store release with a store-assigned or maintainer-held key, pass `BROWSER_RESEARCH_CHROMIUM_KEY=<base64-spki>` when running `node scripts/build.ts`; `dist/build-manifest.json` reports the resulting `chromiumId` and `chromiumAllowedOrigin`.

## Opt-In Native Messaging Protocol (`com.agent_native.research`)

- `nativeMessaging` is declared strictly in `optional_permissions` for both Chromium and Firefox.
- The extension NEVER probes `com.agent_native.research` on startup, panel open, or tab navigation.
- Only when the user clicks **Connect local Claude Code** (or **Check** once connected) does the extension request `nativeMessaging` and call `runtime.sendNativeMessage("com.agent_native.research", request)`.

### Request Shape

```ts
interface NativeHostRequest {
  version: 1;
  kind: "status" | "selection" | "summary" | "organize";
  text: string;
}
```

Constraints enforced before `sendNativeMessage`:

- `status`: `text` is strictly `""` (zero page data).
- `selection` and `summary`: `text` is the exact user-reviewed payload shown in the UI with disclosure, strictly non-empty and at most `8000` characters.
- `organize`: `text` is strictly a JSON array of `[{ "key": string, "title": string }]` (minimum 2 chosen tabs, at most `8000` characters, never URLs or tab IDs).

### Response Shape

```ts
type NativeHostResponse =
  | { ok: true; text: string }
  | { ok: false; error: string };
```

For `kind: "organize"`, when `ok: true`, `text` must be strict JSON matching:

```json
[{ "name": "Group Name", "keys": ["t1", "t2"] }]
```

Before presenting any suggestion for user confirmation, the extension parses strictly via `JSON.parse` and rejects:

- non-JSON or prose-wrapped responses,
- any key not in the explicitly chosen tab-key allowlist,
- any key assigned more than once across or within groups,
- empty group names or empty key arrays.

If `nativeMessaging` permission is declined, the host is not installed, or the host returns `{ ok: false, error }`, the extension surfaces the error honestly and keeps **Copy for Desktop** + local paste-back immediately available.

## Injectable `ResearchReplyProvider` Interface

Desktop or test harnesses can supply a custom reply provider without modifying the extension UI or storage layer. Exported from `src/integration/index.ts`:

```ts
import {
  registerResearchReplyProvider,
  createGuardedReplyProvider,
  type ResearchReplyProvider,
} from "./src/integration/index.ts";
```

Alternatively, attach an implementation to `globalThis.__AGENT_NATIVE_BROWSER_RESEARCH_PROVIDER__` before `ui/app.js` initializes.

`createGuardedReplyProvider(inner)` wraps any provider to enforce:

1. non-empty `userConfirmedAt` timestamp on every request,
2. the 8,000-character ceiling on `selection`, `summary`, and `organize`,
3. strict `[{ key, title }]` stripping on `organize` inputs,
4. strict subset-allowlist validation on `organize` outputs.
