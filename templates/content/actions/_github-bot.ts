import {
  createGitHubAppClient,
  readGitHubAppSettings,
} from "@agent-native/core/provider-api/github-app";

import type { GitHubBotStatus } from "../shared/github-source.js";

export async function readGitHubBotStatus(repository: {
  owner: string;
  repo: string;
}): Promise<GitHubBotStatus> {
  const settings = readGitHubAppSettings();
  if (settings.status !== "configured") {
    if (settings.status === "invalid") {
      console.warn(`[github-bot] ${settings.message}`);
    }
    return { status: "not-set-up" };
  }
  const client = createGitHubAppClient({ credentials: settings.credentials });
  try {
    const installation = await client.findInstallation(repository);
    if (installation.status === "installed") return { status: "ready" };
    if (installation.status === "suspended") return { status: "suspended" };
    return { status: "not-installed", installUrl: client.installUrl() };
  } catch (error) {
    console.warn(
      "[github-bot] couldn't look up the bot's installation:",
      error instanceof Error ? error.message : String(error),
    );
    return { status: "unreachable" };
  }
}
