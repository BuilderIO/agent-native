# Secrets broker proxy

Status: Proposal. Not implemented.

## Assumptions (read first)

I could not open the Slack thread (`C0ATH3CCZT4/p1796139773787319`) from this session, so Sami's comments are not reflected. This spec works from the brief and assumes:

1. Trigger: agent-native apparently broke after provider keys were rotated. Apps read keys from `process.env` or the `app_secrets` table, so a rotation needs a restart or a manual re-save in several places. Separately, `builder-agent-native-workspace` could not be reached through Builder Desktop because Google sign-in was unavailable. Both point to secrets handling being scattered and hard to recover.
2. Goal: the agent/app process never holds high-value secrets. A sibling process holds them, injects credentials into outbound requests, and enforces destination allowlists.
3. "Sibling process" means a separate OS process (and in the cloud, a separate container or a host-side component) with a different UID, not a module inside the app.
4. Vendor claims in section 2 come from public docs fetched during research. Items marked "unverified" could not be confirmed.

First action for whoever can read the thread: compare these assumptions against Sami's comments and update "Open questions".

## Summary

- Put one small proxy ("the broker") next to every agent-native app process. It holds the secrets. The app holds only placeholders.
- The app's outbound HTTP(S) goes through the broker. The broker checks the destination against a default-deny policy, swaps placeholders for real credentials, forwards, and logs.
- Secrets used for local crypto (session signing, encryption keys), non-HTTP protocols (Postgres), or build time cannot be injected by a proxy. They need a different mechanism (section 1).
- About 62 of roughly 120 critical secrets are plain "inject a header on an HTTPS call" and are brokerable on day one. About 14 more are OAuth exchanges the broker can do as a token service.
- Rotation becomes one operation in one place: update the broker's secret source and it takes effect on the next request, with no app restart.

## Non-goals

- Not a general egress firewall or DLP product. Allowlisting is per credential, plus an optional global default-deny.
- Not protection against a compromised broker or host. The broker is the new trusted component.
- Not a replacement for the user-facing secrets UX (`app_secrets`, Dispatch vault). The broker is the runtime delivery path for those values.
- Not brokering inbound webhook verification keys in v1 (verification, not outbound injection).
- Not hiding a secret from a user entitled to see it (for example the owner pasting their own key).

## 1. Inventory and classification

Source: grep of `.env.example` files, `process.env` / `import.meta.env` reads under `packages/core`, `templates/*`, scaffolds, `netlify.toml`, Docker files, and `.github/workflows`. This is a sample, not exhaustive. The full maintainer list is `docs/environment-variables.md`. Counts are approximate. Hosts marked (inferred) were not read in code.

Existing state worth knowing:

- Many template credentials are not plain env reads. They are declared with `registerRequiredSecret` / `resolveSecret` and stored encrypted in `app_secrets` (`packages/core/src/secrets/`). The env var name is only a fallback or a key name.
- `packages/core/src/secrets/substitution.ts` already resolves `${keys.NAME}` in tool URLs, headers and bodies after the model emits a call, so the raw value never enters model context. That is an in-process placeholder scheme. The broker moves the substitution out of process.
- `builder-agent-native-workspace/AGENTS.md` already bans app code from reading `process.env` and says connector keys come from the Dispatch vault.

Legend: **Yes** = header/query/body injection or token service in the broker. **Partial** = broker helps but a secret remains elsewhere. **No** = needs another mechanism.

### 1.1 Critical secrets

| Group                          | Variables (examples)                                                                                                                                                                                                                                                                             | Use                                                          | Brokerable              | What cannot be handled, and why                                                                                                                                                                                                                                                                                                         |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| LLM providers                  | `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `MISTRAL_API_KEY`, `COHERE_API_KEY`, `OPENROUTER_API_KEY`, `VOYAGE_API_KEY`, `NETLIFY_AI_GATEWAY_KEY`                                                                                                                   | Bearer / `x-api-key` to a fixed host                         | **Yes**                 | Nothing. SSE streaming must pass through unbuffered. SDKs that validate key format need a format-valid placeholder (3.4).                                                                                                                                                                                                               |
| Builder                        | `BUILDER_PRIVATE_KEY`, `BUILDER_CMS_PRIVATE_KEY`                                                                                                                                                                                                                                                 | Bearer to `api.builder.io` / `builder.io`                    | **Yes**                 | `BUILDER_PUBLIC_KEY` is CFG and stays in env. `BUILDER_PRIVATE_KEY` also gates feature detection (image gen, web search), so the app must see "key present" via a placeholder.                                                                                                                                                          |
| Google service accounts        | `GOOGLE_SERVICE_ACCOUNT_KEY`, `GOOGLE_APPLICATION_CREDENTIALS(_JSON)`                                                                                                                                                                                                                            | JWT-bearer token exchange, then Bearer to `*.googleapis.com` | **Yes (token service)** | The private key signs JWTs, so the broker signs and injects short-lived tokens. Client libraries that load the JSON file locally must be pointed at the broker (3.5).                                                                                                                                                                   |
| OAuth client secrets           | `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_SECRET`, `NOTION_CLIENT_SECRET`, `SLACK_CLIENT_SECRET`, `ZOOM_CLIENT_SECRET`, `FIGMA_CLIENT_SECRET`, `GITHUB_INTEGRATION_CLIENT_SECRET`                                                                                                                   | Token exchange / refresh body                                | **Yes**                 | Better Auth does the Google/GitHub sign-in exchange inside the app, so the token endpoint host must be routed through the broker with the secret injected into the form body.                                                                                                                                                           |
| OAuth refresh/access tokens    | per-user tokens in `app_secrets` (Notion, Google, Zoom, Slack)                                                                                                                                                                                                                                   | Bearer on provider calls, refresh via token endpoint         | **Yes (token service)** | Broker must own refresh and write rotated refresh tokens back. Needs single-flight refresh to avoid double-use failures.                                                                                                                                                                                                                |
| SaaS keys, header auth         | `SLACK_BOT_TOKEN`, `TELEGRAM_BOT_TOKEN`, `WHATSAPP_ACCESS_TOKEN`, `RESEND_API_KEY`, `SENDGRID_API_KEY`, `GITHUB_TOKEN`, `NOTION_API_KEY`, `HUBSPOT_*`, `GONG_*`, `FIGMA_ACCESS_TOKEN`, `GRANOLA_API_KEY`, `EXPO_ACCESS_TOKEN`, `TWITTER_API_KEY`, `AMPLITUDE_*`, `MIXPANEL_*`, `POSTHOG_API_KEY` | Bearer / Basic / custom header                               | **Yes**                 | Telegram puts the token in the URL path, so it needs path-template injection. Basic auth needs base64 composition in the broker.                                                                                                                                                                                                        |
| SaaS keys, query param         | `GOOGLE_API_KEY`, `GOOGLE_CALENDAR_API_KEY`, `LOGO_DEV_SECRET_KEY`                                                                                                                                                                                                                               | `?key=`                                                      | **Yes**                 | Query rewriting. Redact query strings in logs.                                                                                                                                                                                                                                                                                          |
| AWS SigV4                      | `ASSETS_STORAGE_ACCESS_KEY_ID`, `ASSETS_STORAGE_SECRET_ACCESS_KEY`                                                                                                                                                                                                                               | Signature over the full request                              | **Partial**             | A proxy cannot add a SigV4 header without re-signing the whole request. Broker can re-sign for known buckets or mint presigned URLs. Later phase.                                                                                                                                                                                       |
| User-configured hosts          | `PROMETHEUS_BEARER_TOKEN`, custom MCP server tokens                                                                                                                                                                                                                                              | Bearer to a user-defined host                                | **Partial**             | The destination is user-supplied, so a rule must be created at configuration time and bound to the secret. Otherwise this is the exfiltration hole the design is meant to close.                                                                                                                                                        |
| Databases                      | `DATABASE_URL`, `NETLIFY_DATABASE_URL(_UNPOOLED)`, `<APP>_DATABASE_URL`, `ANALYTICS_DATABASE_URL`                                                                                                                                                                                                | Postgres/libsql wire protocol                                | **No (v1)**             | Not HTTP. A Postgres-protocol proxy that swaps auth at connect time is possible but is a separate component. v1: keep in the app, restrict network to the DB host, use per-app least-privilege roles.                                                                                                                                   |
| Session / signing / encryption | `BETTER_AUTH_SECRET`, `A2A_SECRET`, `SECRETS_ENCRYPTION_KEY`, `WORKSPACE_SECRETS_ENCRYPTION_KEY(_PREVIOUS)`, `OAUTH_STATE_SECRET`, `BUILDER_IDENTITY_COOKIE_SECRET`, `NOTION_STATE_SECRET`, `AUTH_SECRET`, `NEON_AUTH_COOKIE_SECRET`                                                             | Local HMAC/JWT/AES on the request hot path                   | **No**                  | Used in-process for crypto and never sent anywhere. Moving them needs a broker `sign/verify/encrypt/decrypt` API (latency per request, core changes), or handing the app only narrowly derived subkeys (the shape of `derived-secret.ts`). They stay in app memory in v1. Most important follow-up, because theft means cookie forgery. |
| Inbound webhook verification   | `SLACK_SIGNING_SECRET`, `TELEGRAM_WEBHOOK_SECRET`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `EMAIL_INBOUND_WEBHOOK_SECRET`, `*_CRON_SECRET`, `BRAIN_JOBS_SECRET`                                                                                                                          | Compare / HMAC on inbound requests                           | **No (v1)**             | Inbound, not outbound. Could become a broker `verify` call. A leak lets an attacker forge inbound events, not spend money.                                                                                                                                                                                                              |
| Static tokens                  | `ACCESS_TOKEN(S)`, `AGENT_NATIVE_MCP_HUB_TOKEN`, `PLAN_*_TOKEN`, `BRAIN_INGEST_TOKEN`, `CLIPS_MEDIA_WORKER_SECRET`                                                                                                                                                                               | Inbound compare, or Bearer to another app                    | **Partial**             | Outbound uses are **Yes**. Inbound compare is **No**.                                                                                                                                                                                                                                                                                   |
| Turnstile, Vercel bypass       | `TURNSTILE_SECRET_KEY`, `VERCEL_AUTOMATION_BYPASS_SECRET`                                                                                                                                                                                                                                        | Body param / header to a fixed host                          | **Yes**                 | Vercel bypass targets the app's own URL, so the broker needs an allowed self-route.                                                                                                                                                                                                                                                     |
| Build and release              | `SENTRY_AUTH_TOKEN`, `NPM_TOKEN`, Apple signing certs, Tauri signing key, migration `*_DATABASE_URL_SECRET`                                                                                                                                                                                      | Build tooling only                                           | **No**                  | Out of scope. They belong in CI secret stores and must never be present in the agent runtime.                                                                                                                                                                                                                                           |
| CI test/alerting               | `QA_SLACK_BOT_TOKEN`, `PAGERDUTY_ROUTING_KEY`, `MAILOSAUR_API_KEY`, `BROWSERBASE_API_KEY`, `BETA_E2E_SESSION_TOKENS`, eval LLM keys                                                                                                                                                              | Header on HTTPS from CI                                      | **Yes (later)**         | CI could use the broker as a sidecar. Not v1.                                                                                                                                                                                                                                                                                           |

### 1.2 Non-secrets (stay in env or `agent-native.config.ts`)

- **Non-secret config (about 135):** URLs, flags, ids, allowlists, tuning, platform vars (`APP_URL`, `NITRO_PRESET`, `SLACK_ALLOWED_TEAM_IDS`, `GOOGLE_CLIENT_ID`, `*_BASE_URL`). Three may embed secrets and must be reclassified and split: `MCP_SERVERS`, `TRACKING_WEBHOOK_URL`, `IDENTITY_SSO_APP_REGISTRY_JSON`.
- **Public/client (about 25):** `VITE_*`, Sentry DSNs, GA/GTM ids, PostHog public key, Google Picker keys. Public by design. Do not move.
- `*_BASE_URL` overrides become part of the policy surface (3.6), because they decide where traffic goes.

### 1.3 Findings

1. The brokerable majority is simple: bearer/header/query injection to a known host.
2. The un-brokerable core is the crypto and database group, whose theft means account takeover or data access. v1 narrows the blast radius to spend and third-party data. It does not remove the biggest remaining risks, and this spec says so rather than overselling.
3. `packages/docs/public/examples/self-hosted-chat/docker-compose.yml` hardcodes a placeholder `BETTER_AUTH_SECRET` and runs Postgres with `trust` auth. Fix independently of this work.

## 2. How others solve this

| System                                        | Mechanism                                                                                                                                                                                                                                                                                                       | Strengths                                                                                                                         | Tradeoffs                                                                                                                                                  | Source                                                                                                                                                                                                                 |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Anthropic, Claude Code on the web             | Git and signing credentials stay outside the sandbox. A git proxy validates the scoped token, branch and repo, then attaches the real credential. Environment "network secrets" are held outside and attached to matching outbound requests. Custom domain allowlists.                                          | Agent never sees the token. Protocol-aware git checks.                                                                            | Self-hosted environments don't get network secrets. Proxy is a high-value target.                                                                          | [docs](https://code.claude.com/docs/en/claude-code-on-the-web), [blog](https://www.anthropic.com/engineering/claude-code-sandboxing)                                                                                   |
| Anthropic sandbox-runtime and Agent SDK guide | All network goes through a unix socket to a proxy outside the sandbox that filters domains. Optional TLS termination with a generated CA runs hooks for credential injection. The guide recommends a proxy outside the agent environment that injects keys.                                                     | Not bypassable by ignoring proxy env vars on Linux.                                                                               | Without TLS termination the proxy sees only hostnames, so allowing `github.com` allows pushes to any repo. Breaks protocols that ignore proxies.           | [sandbox-runtime](https://github.com/anthropic-experimental/sandbox-runtime), [secure deployment](https://platform.claude.com/docs/en/agent-sdk/secure-deployment)                                                     |
| Vercel Sandbox                                | Host-side firewall outside the microVM. For configured domains it terminates TLS with a per-sandbox CA, matches host, path, method, query and headers, then injects the credential. Other TLS is matched by SNI and passed through.                                                                             | Closest to this spec. Each credential is bound to its hosts, so exfiltrating env yields nothing. CA is disposed with the sandbox. | Needs CA trust. Pinned clients fail.                                                                                                                       | [firewall](https://vercel.com/docs/sandbox/concepts/firewall), [credentials](https://vercel.com/docs/sandbox/credentials), [blog](https://vercel.com/blog/a-sandbox-without-a-network-boundary-is-only-half-a-sandbox) |
| Cloudflare Sandbox SDK                        | Programmable outbound handlers run in the Worker, outside the container. Catch-all and per-host handlers read secrets from Worker env or KV and add headers. Host allow/deny lists. HTTPS interception is opt-in with an ephemeral CA.                                                                          | Code-level policy, secrets stay in the Worker.                                                                                    | Ports 80/443 only. The docs I read were for an early SDK version and may have changed.                                                                     | [outbound traffic](https://developers.cloudflare.com/sandbox/sdk/guides/outbound-traffic/)                                                                                                                             |
| OpenAI Codex cloud                            | Agent-phase internet is off by default while setup scripts have access. Per environment: off, or on with domain presets, optionally limited to GET/HEAD/OPTIONS. Docs warn that enabling access risks secret exfiltration. "Secrets only during setup" was not confirmed from the pages I fetched (unverified). | Simple mental model.                                                                                                              | If secrets are setup-only, runtime authenticated calls are impossible. An allowlist alone does not protect a secret the agent can read.                    | [internet access](https://developers.openai.com/codex/cloud/internet-access)                                                                                                                                           |
| Fly.io `superfly/tokenizer`                   | Clients hold a sealed (encrypted) secret that carries injection instructions and `allowed_hosts`. The proxy decrypts, injects, and re-encrypts upstream. `ssokenizer` handles OAuth so apps hold only sealed tokens.                                                                                            | No CA. Sealed secret is useless elsewhere.                                                                                        | Client must route through the proxy. A past advisory showed an authorized client could probe a secret via a format parameter, hence dst/format allowlists. | [tokenizer](https://github.com/superfly/tokenizer), [advisory](https://advisories.gitlab.com/golang/github.com/superfly/tokenizer/GHSA-f28g-86hc-823q/), [ssokenizer](https://github.com/superfly/ssokenizer)          |
| Daytona                                       | CIDR and domain allowlists (wildcards), live updates. Its egress proxy terminates TLS with a Daytona CA for domain-allowlisted HTTPS. `outboundProxyUrl` chains to your own proxy. No native injection documented.                                                                                              | Easy to chain to a custom broker.                                                                                                 | Allowlist only.                                                                                                                                            | [network limits](https://www.daytona.io/docs/en/network-limits/)                                                                                                                                                       |
| Modal                                         | Outbound policies by domain/CIDR, mutable at runtime. Docs mention per-domain secret injection and an experimental HTTPS inspection sidecar. Mechanics unverified (guide did not load).                                                                                                                         | Runtime-mutable.                                                                                                                  | Details unverified.                                                                                                                                        | [networking](https://modal.com/docs/guide/sandbox-networking)                                                                                                                                                          |
| E2B                                           | Allow/deny lists by IP/CIDR and domain. Docs list request transforms and "Secrets and Identity", but that content did not load. Mechanism unverified.                                                                                                                                                           |                                                                                                                                   |                                                                                                                                                            | [internet access](https://e2b.dev/docs/sandbox/internet-access)                                                                                                                                                        |
| GitHub Copilot coding agent                   | Org/repo firewall with a dependency allowlist and custom domain rules. Covers only processes started through the agent's Bash tool plus Playwright. GitHub says it is not comprehensive. No secret brokering.                                                                                                   | Cheap exfiltration reduction.                                                                                                     | Not credential isolation. Bypassable.                                                                                                                      | [firewall docs](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/customize-the-agent-firewall)                                                                                               |

Not researched (search budget ran out): mitmproxy-based injection, Envoy/Istio credential injection, HashiCorp Vault Agent, Doppler, 1Password and Infisical agents. They are the likelier references for the secret-source side (3.9) than for the proxy side.

### 2.1 Patterns and tradeoffs

1. **Host-side TLS-terminating proxy with per-sandbox CA** (Vercel, Cloudflare, Daytona, sandbox-runtime). Transparent to tools and can scope by path and method. Cost: CA trust everywhere, pinned clients break, the proxy becomes the crown jewel.
2. **Sealed secret plus explicit proxy** (Fly). No CA. Cost: the client must route through the proxy.
3. **Setup-phase-only secrets** (Codex). Simplest. Cost: no authenticated runtime calls.
4. **Allowlist without injection** (Copilot, E2B, Daytona, Codex). Limits where data goes, not what the agent can read. A secret in agent memory can still leave through any allowed host.
5. **Network confinement** (sandbox-runtime). Forces traffic through the proxy. Cost: protocols that ignore proxies break.
6. **Protocol-specific brokers** (git proxy, ssokenizer). Finer control than domains, one broker per protocol.

**Decision:** base-URL rewrite plus placeholders as the default path (no CA for code we control), TLS interception only as an opt-in compatibility mode for third-party tools in the cloud container, and network confinement where the platform allows it.

## 3. Design

### 3.1 Architecture

```mermaid
flowchart LR
  subgraph Host["Sandbox / container / desktop"]
    App["agent-native app + agent tools<br/>(placeholders only)"]
    Broker["secrets broker (sibling process)<br/>secrets, policy, audit"]
  end
  Store["secret source<br/>(env file / OS keychain / Dispatch vault / Builder cloud)"]
  Ext["Provider APIs<br/>(api.anthropic.com, slack.com, ...)"]
  App -- "unix socket or loopback<br/>placeholders" --> Broker
  Broker -- "real credentials over TLS" --> Ext
  Store --> Broker
  Broker -.-> Log[(append-only audit log)]
```

- The broker is a separate process, ideally a separate UID (local) or a sidecar container (cloud). It listens on a **unix domain socket** by default, with loopback TCP as a fallback (Windows, Desktop).
- The app gets **no secret values** in env, files, or argv. It gets the broker address, a per-session broker token (not a provider credential), and placeholders.
- Policy and secrets load at broker start from the secret source. The app can request a reload but cannot read values.
- Implementation language: Node/TypeScript in `packages/core` (reuses `substitution.ts` semantics, ships with the framework). Go or Rust is open if memory safety or footprint matter.

### 3.2 How traffic reaches the broker

| Mode                                   | How                                                                                                                                                                              | CA needed | Covers                                                                | Use                                                                         |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| A. Base-URL rewrite                    | `ANTHROPIC_BASE_URL`, `OPENAI_BASE_URL`, `OPENROUTER_BASE_URL`, `BUILDER_GATEWAY_BASE_URL` etc. point at `http://broker/<route>`. Most already exist as `*_BASE_URL` vars.       | No        | Framework code and SDKs honoring a base URL                           | **Default.** Plain HTTP over the local socket, broker re-encrypts upstream. |
| B. Explicit forward                    | Core's outbound helpers (`provider-api`, automation web requests) call `http://broker/forward` with a target header and placeholders. Extends the existing `${keys.NAME}` layer. | No        | All framework-originated calls                                        | Default for tools and automations.                                          |
| C. `HTTPS_PROXY` plus TLS interception | `HTTP(S)_PROXY`, `NODE_USE_ENV_PROXY=1`, `NODE_EXTRA_CA_CERTS`, `SSL_CERT_FILE`, `REQUESTS_CA_BUNDLE`, `GIT_SSL_CAINFO`                                                          | **Yes**   | Arbitrary third-party tools the agent runs (curl, gh, pip, npm, SDKs) | **Opt-in**, cloud container only.                                           |

Confinement: in the cloud container, block direct egress (network policy or namespace) so the broker is the only way out. Without it a prompt-injected agent can skip the proxy, and env-var proxying is only advisory. Local dev and Desktop cannot confine, see 3.8.

### 3.3 TLS interception, CA trust and risks (mode C only)

The broker generates a **per-session CA** (ECDSA P-256), keeps the key in broker memory only, and signs leaf certs on demand for **only** hosts that have an injection rule. All other hosts get a CONNECT tunnel matched by SNI with no decryption (as Vercel does). The CA cert goes in a readable bundle referenced by the trust env vars above. The CA key never touches disk and is destroyed at session end. It is never installed in the OS trust store.

| Risk                                                   | Mitigation                                                                                          |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| CA key theft enables MITM of anything the agent trusts | Memory-only key, separate UID, session lifetime, trust scoped to agent child processes via env vars |
| Decrypting hosts with no rule                          | Only hosts with an injection rule are decrypted                                                     |
| Pinned clients or tools ignoring trust vars break      | Documented incompatibility list. Fall back to mode A/B or deny, never silently bypass               |
| Broker sees plaintext bodies                           | Never log bodies. Metadata only (3.7). Body size cap                                                |
| Agent reads the CA bundle and mounts its own MITM      | Harmless without the CA key                                                                         |
| HTTP/2, websockets, SSE, large uploads                 | Stream end to end. Websockets are a later item                                                      |
| Domain fronting (SNI differs from Host)                | Require `SNI == Host` for injected requests                                                         |

### 3.4 Credential placeholder scheme

Placeholders are useless outside the broker, and a secret is injected only toward hosts its policy names.

- Env-style placeholder: `bkr_<NAME>` (for example `ANTHROPIC_API_KEY=bkr_ANTHROPIC_API_KEY`). A per-secret `placeholderShape` mimics the real prefix where SDKs validate it (`sk-ant-bkr-...`).
- In tool strings `${keys.NAME}` stays, but resolves to the placeholder. Placeholder-to-value happens only in the broker.
- The broker substitutes only at the locations the matching rule declares (header, query param, path segment, form or JSON field). A placeholder pasted into a body bound for an attacker host stays inert.
- A placeholder sent to a host outside its rule is **rejected** and audited, never forwarded and never replaced.
- Response scrubbing: if an upstream echoes the injected value (some APIs reflect keys in errors), the broker redacts it before returning to the app.
- The per-session broker token authenticates the app to the broker. It grants "use secrets per policy", not any value, and expires with the session.

### 3.5 Token services (OAuth and service accounts)

- **OAuth refresh:** the broker stores refresh tokens, refreshes single-flight, caches access tokens until near expiry, injects `Authorization: Bearer`, and writes rotated refresh tokens back. The app never sees either token.
- **Google service accounts:** the broker holds the JSON key, signs the JWT, and caches tokens. Libraries that normally load the key file are pointed at a broker-served token endpoint (mechanism to be verified per library).
- **Sign-in code exchange (Better Auth):** the token endpoint is routed through the broker with `client_secret` injected into the form body. This is the main core change in phase 2.

### 3.6 Policy config format

One file, `broker.policy.yaml`, read only by the broker. It holds names and rules, no secret values, so it can be versioned in the app repo. Default deny.

```yaml
version: 1
defaultAction: deny # deny | allow-passthrough (dev only)
secrets:
  ANTHROPIC_API_KEY:
    source: store # store | env-file | keychain | dispatch-vault
    placeholderShape: "sk-ant-bkr-{rand}"
    rules:
      - hosts: ["api.anthropic.com"]
        methods: [POST]
        paths: ["/v1/messages", "/v1/messages/count_tokens"]
        inject: { header: "x-api-key" }
  SLACK_BOT_TOKEN:
    rules:
      - hosts: ["slack.com"]
        paths: ["/api/*"]
        inject: { header: "Authorization", prefix: "Bearer " }
  TELEGRAM_BOT_TOKEN:
    rules:
      - hosts: ["api.telegram.org"]
        inject: { pathTemplate: "/bot{secret}/" }
  GOOGLE_CLIENT_SECRET:
    rules:
      - hosts: ["oauth2.googleapis.com"]
        paths: ["/token"]
        methods: [POST]
        inject: { formField: "client_secret" }
  NOTION_OAUTH: # token service
    type: oauth2-refresh
    tokenUrl: "https://api.notion.com/v1/oauth/token"
    rules:
      - hosts: ["api.notion.com"]
        inject: { header: "Authorization", prefix: "Bearer " }
egress:
  passthrough: # allowed destinations with no injection
    - "*.agent-native.com"
    - "registry.npmjs.org"
limits:
  maxBodyBytes: 33554432
  perSecretRps: 20
```

- A rule matches host (exact or `*.` wildcard, no bare `*`), method, path glob, and optional header/query conditions.
- Wildcards over hosts that serve user content (for example `*.github.io`) are rejected at load.
- User-configured hosts (Prometheus, custom MCP servers, custom `*_BASE_URL`) are added only through an authenticated admin action that creates a rule bound to the secret. The agent cannot add or widen rules.
- The broker refuses to start on invalid policy. `GET /_broker/policy` returns a sanitized view (no values) for the UI.

### 3.7 Audit logging

- One JSON line per decision: timestamp, session id, secret **name** (never value), host, method, path (query redacted), rule id, action (`injected`, `denied`, `passthrough`, `response-redacted`), status, bytes, latency, calling tool if provided.
- Append-only file owned by the broker, with a read-only tail endpoint for the UI. In cloud it also ships to the existing logging pipeline.
- Alert on: a placeholder sent to an unknown host (strong prompt-injection or exfiltration signal), repeated denies, a secret used from a new host, response redaction firing.
- Never log bodies or auth headers.

### 3.8 Behavior by environment

|                  | Local dev                                                                  | Builder Desktop                                                           | Cloud container                                                                                       |
| ---------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Broker           | Child of the dev CLI, same OS user                                         | Bundled with the Electron app, own socket in the user data dir            | Sidecar container with separate UID and filesystem                                                    |
| Transport        | unix socket, loopback TCP on Windows                                       | same                                                                      | unix socket on a shared volume, or pod-local loopback                                                 |
| Secret source    | `.env.local` read only by the broker, or OS keychain                       | OS keychain plus Builder account vault. Must not depend on Google sign-in | Builder-managed secret store mounted into the broker container only                                   |
| Confinement      | None. Guarantee is no accidental leak via env dump, logs, or model context | None for the app. Keychain ACLs protect values from other apps            | Network policy forces egress through the broker. Real guarantee against prompt-injection exfiltration |
| TLS interception | Off                                                                        | Off by default                                                            | Opt-in                                                                                                |

Honest limit: outside the cloud container the agent runs with the user's privileges and could read the secret source directly. There the broker prevents accidental leakage, not a determined local attacker.

### 3.9 Secret sources and rotation (the key-rotation incident)

- Sources are pluggable: `env-file`, `keychain`, `dispatch-vault` (existing `app_secrets`), `builder-cloud`. One active source per deployment plus an ordered fallback.
- **Hot reload:** `SIGHUP` or admin-only `POST /_broker/reload` re-reads the source. The next request uses the new value. No app restart.
- **Rotation without breakage:** a secret may carry `current` and `previous`. On an upstream `401`, the broker retries once with `previous` and emits a `rotation-fallback` event.
- **One place to rotate:** apps hold only placeholders, so rotation no longer touches every app, template, CI file and desktop install.
- **Health surface:** `GET /_broker/status` returns per secret `{name, present, lastUsedAt, lastStatus, lastAuthFailureAt}`. A 401/403 streak shows as "credential rejected, likely rotated" in the UI and in the agent's error text, instead of an opaque failure.
- **Desktop sign-in dependency:** the broker must start and serve cached secrets with no network and no Google sign-in. Authentication to the Builder vault is a source concern with a local cache, so a sign-in outage degrades to cached values rather than an outage.

### 3.10 Failure modes

| Failure                        | Behavior                                                                                                                           |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| Broker down or socket missing  | Credentialed calls fail closed with `secrets broker unavailable`. App stays up for non-credentialed routes. No fallback to raw env |
| Policy invalid                 | Broker refuses to start, app shows the policy error                                                                                |
| Secret missing                 | Denied with `secret_not_configured:<NAME>`, surfaced in onboarding UI                                                              |
| Upstream 401/403               | Passed through, audited, `previous` tried once                                                                                     |
| Overload                       | Per-secret rate limit, bounded queue, 503 with retry hint. Streams not buffered                                                    |
| Secret source unreachable      | Serve cached values until TTL, then fail closed                                                                                    |
| Placeholder sent to wrong host | Reject and audit, never forward                                                                                                    |
| Tool lacks CA trust (mode C)   | Tool TLS error. Documented, not silently bypassed                                                                                  |
| Broker crash loop              | Supervisor restarts with backoff. Persistent failure shows in status                                                               |

### 3.11 Threat model

Assets: provider keys, OAuth tokens, signing/encryption keys, DB credentials. The broker and secret source are trusted. The app, agent, tools and all model-influenced content are untrusted.

| Threat                                                                | Today                | With broker (v1)                                                                           |
| --------------------------------------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------ |
| `printenv` / env dump by the agent                                    | Leaks all keys       | Only placeholders. Un-brokerable secrets (section 1) still leak                            |
| Secrets in logs, traces, error pages                                  | Possible             | Placeholders only. Broker redacts echoed values                                            |
| Prompt injection tells the agent to POST a key to an attacker host    | Works                | No value to send. Placeholder to an attacker host is rejected                              |
| Prompt injection uses the key through the app against an allowed host | Works                | Still possible within policy. Bounded by method/path rules and rate limits, not eliminated |
| Compromised dependency in the app process                             | Reads memory and env | Cannot read brokered values. Can still read in-process crypto keys                         |
| Agent edits policy or reads the secret source                         | n/a                  | Protected by UID separation in cloud only (3.8)                                            |
| Tool redirects a `*_BASE_URL` elsewhere                               | Possible             | Base URLs are broker routes. Unknown targets are denied                                    |
| Broker compromise                                                     | n/a                  | Full exposure. Keep the surface minimal, separate UID, no body logging, no plugins in v1   |
| Rotated or revoked key                                                | Silent breakage      | Status surface and `previous` fallback                                                     |

## 4. Migration plan

1. No flag day. The broker is opt-in per app. Secrets keep resolving through `resolveSecret`. With the broker on, callers that will send the value over HTTP get the placeholder, and the real value exists only in the broker.
2. Replace direct `process.env.X_API_KEY` reads in HTTP-calling code with a `getBrokeredCredential(name)` helper that returns the placeholder when the broker is active and the real value otherwise, so serverless deploys keep working unchanged.
3. Serverless hosts (Netlify functions) cannot run a sibling process. Either the broker is a remote Builder-hosted service reached over an authenticated URL, or the feature stays off there (open question 2).
4. Convert one provider group at a time: LLM keys, Builder, Slack/Telegram/WhatsApp/email, OAuth token services, then the long tail.
5. Remove brokered secrets from per-app `.env.example` as each app converts, replacing them with `broker.policy.yaml` entries.
6. Add a "Brokered" column to `docs/environment-variables.md`.

## 5. Phased rollout

| Phase                        | Scope                                                                                                                                                                                              | Exit criteria                                                                  |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 0. Prerequisites             | Read Sami's thread and settle open questions 1-4. Fix the `docker-compose.yml` placeholder secret. Add the Brokered column to the env inventory.                                                   | Questions answered                                                             |
| 1. Local broker, LLM keys    | Broker process, unix socket, policy format, audit log, hot reload, `previous` fallback, base-URL rewrite for Anthropic/OpenAI/OpenRouter/Builder gateway, `getBrokeredCredential`, status endpoint | LLM keys absent from app env in dev. Rotation without restart demonstrated     |
| 2. Header and OAuth coverage | Generic header/query/path/form injection, OAuth refresh service, Better Auth token exchange, Google service-account signing, response scrubbing                                                    | All "Yes" rows in 1.1 converted. Exfiltration test suite passes                |
| 3. Cloud container           | Sidecar topology, network confinement, builder-cloud source, optional TLS interception, git proxy                                                                                                  | Agent in a cloud container has no brokered secrets in env and no direct egress |
| 4. Desktop                   | Bundled broker, OS keychain source, offline start without Google sign-in                                                                                                                           | Desktop works with sign-in unavailable                                         |
| 5. Harder secrets            | Broker crypto API for `BETTER_AUTH_SECRET`/`A2A_SECRET`/encryption keys, SigV4 re-signing, Postgres wire proxy (evaluate)                                                                          | A decision per item, not committed upfront                                     |

## 6. Testing

- Unit: policy matching (host wildcards, path globs, fronting), substitution only at declared locations, response scrubbing, single-flight refresh.
- Integration: a fake provider asserts the real key arrives only on the allowed host and path. A malicious-host test asserts the placeholder is rejected and the real value never leaves.
- Security regression: env dump, log scan, prompt-injection exfiltration attempts, `*_BASE_URL` tampering, SNI/Host mismatch.
- Rotation: swap the secret in the source, the next request succeeds, no restart.
- Desktop and cloud smoke: broker unavailable, source unreachable, offline start.

## 7. Open questions

1. What did Sami's thread ask for beyond this brief (scope, priority, rejected approaches)? Not read.
2. Serverless (Netlify/Vercel): hosted remote broker, or excluded? A remote broker adds a network hop and a new trust relationship with Builder.
3. Cloud container: separate container with its own UID, or a host-side component like Vercel's? Depends on Fusion infrastructure owners.
4. Is a Builder-hosted vault the intended Desktop source, and how does it authenticate when Google sign-in is unavailable (the failing case in the incident)?
5. Broker language: Node reuse versus Go/Rust?
6. Should `BETTER_AUTH_SECRET` and `A2A_SECRET` move behind a broker crypto API despite the per-request latency?
7. Do we need mode C at all? Measure which tools agents run actually bypass base-URL overrides before building it.
8. Modal, E2B and Cloudflare mechanics are unverified. Is more research needed before fixing the policy schema?
9. User-supplied hosts (custom MCP servers, Prometheus): admin-approved rule at creation time, or per-use consent?
10. Does Desktop need OS-level isolation (separate user or sandbox) for the broker to be meaningful, or is "prevents accidental leaks" enough?
