import { z } from "zod";

export const integrationsConfig = z.object({
  durableDispatch: z
    .boolean()
    .optional()
    .meta({
      env: ["AGENT_INTEGRATION_DURABLE_DISPATCH"],
      doc: "Use a durable background function for integration work. Explicit false stops an enabled rollout; unset leaves it unavailable.",
    }),
  allowUnverifiedWebhooks: z
    .boolean()
    .default(false)
    .meta({
      env: ["AGENT_NATIVE_ALLOW_UNVERIFIED_WEBHOOKS"],
      doc: "Skip inbound webhook signature verification. Development only — every adapter that reads this treats it as a bypass of sender authentication.",
    }),
  webhookBaseUrl: z
    .string()
    .min(1)
    .optional()
    .meta({
      env: ["WEBHOOK_BASE_URL"],
      doc: "Optional public base URL for self-callback and webhook targets.",
    }),
  oauthRelayUrl: z
    .url({ protocol: /^https$/ })
    .optional()
    .meta({
      env: ["AGENT_NATIVE_OAUTH_RELAY_URL"],
      doc: "Base URL of an OAuth relay (`{base}/callback`, `{base}/result`) for apps framed on a host that refuses top-level visits. Set by that host; unset keeps OAuth redirects on the app origin.",
    }),
  platforms: z
    .array(z.string().min(1))
    .optional()
    .meta({
      env: ["AGENT_NATIVE_INTEGRATION_PLATFORMS"],
      doc: "Integration platforms to mount, comma-separated, each matched against an adapter's `platform` id (slack, telegram, whatsapp, microsoft-teams, discord, google-docs, email). Unset mounts every adapter; a name no adapter provides throws at plugin init.",
    }),
  slackInternalTeamIds: z
    .array(z.string().min(1))
    .optional()
    .meta({
      env: ["SLACK_INTERNAL_TEAM_IDS"],
      doc: "Slack workspace (team) ids allowed to run a user-only Slack install, comma-separated. Unset or empty refuses every user-only install; malformed ids are ignored rather than widened.",
    }),
  slackUserInstallBootstrap: z
    .boolean()
    .default(false)
    .meta({
      env: ["SLACK_USER_INSTALL_BOOTSTRAP"],
      doc: "Allow the first user-only Slack install while `slackInternalTeamIds` is still empty, so the workspace id can be learned and pinned. Ignored once the allow-list has an entry; turn it off after pinning.",
    }),
});
