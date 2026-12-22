import { CONNECT_TO_YOUR_AGENT_FLAG } from "../feature-flags/registry.js";
import { defineLab } from "./registry.js";

export const CHATGPT_SUBSCRIPTION_LAB = defineLab({
  key: "chatgpt-subscription",
  displayName: "ChatGPT plan access",
  displayNameKey: "agentChat.settingsModel.chatgptTitle",
  descriptionKey: "agentChat.settingsModel.chatgptDescription",
  keywords: "OpenAI Codex GPT Plus Pro OAuth",
});

export const T3_CODE_AGENTS_LAB = defineLab({
  key: "t3-code-agents",
  displayName: "T3 Code agents",
  displayNameKey: "agentChat.settingsModel.t3CodeTitle",
  descriptionKey: "agentChat.settingsModel.t3CodeDescription",
  keywords: "T3 Code Claude Code Codex agents comments tag MCP",
});

/** @deprecated The connection prompt no longer uses a Labs toggle. */
export const CONNECT_TO_YOUR_AGENT_LAB = defineLab({
  key: "connect-to-your-agent",
  legacyFlagKeys: [CONNECT_TO_YOUR_AGENT_FLAG.key],
  displayName: "Connect to your agent",
  displayNameKey: "agentChat.settingsShell.appGroup.connectToYourAgent",
  descriptionKey:
    "agentChat.settingsShell.appGroup.connectToYourAgentDescription",
  keywords: "Connect agent Claude ChatGPT Codex Cursor T3 Code MCP llms.txt",
});

/**
 * One Google consent covers Gmail and Calendar, so connecting either makes
 * both ready. On by default; turning it off restores one consent per service.
 */
export const GOOGLE_SUITE_LAB = defineLab({
  key: "google-suite-connect",
  defaultEnabled: true,
  displayName: "Connect Google once",
  displayNameKey: "agentChat.settingsShell.appGroup.googleSuiteConnect",
  descriptionKey:
    "agentChat.settingsShell.appGroup.googleSuiteConnectDescription",
  keywords: "Google Gmail Calendar Drive account connect once reconnect",
});

/** Labs Core defines; Settings lists the ones an app's server registered. */
export const CORE_LABS = [
  CHATGPT_SUBSCRIPTION_LAB,
  T3_CODE_AGENTS_LAB,
  GOOGLE_SUITE_LAB,
] as const;
