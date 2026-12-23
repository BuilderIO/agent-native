import {
  createGitHubAppClient,
  readGitHubAppSettings,
} from "@agent-native/core/provider-api/github-app";
import type { GitHubWriteTarget } from "@agent-native/core/provider-api/github-git";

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

/**
 * One App client while the deployment's App stays the same, so the bot's
 * installation tokens are reused until they near expiry.
 */
let botClient: {
  appId: string;
  client: ReturnType<typeof createGitHubAppClient>;
} | null = null;

/** Whether this deployment has a GitHub App for Content's bot at all. */
export function isGitHubBotSetUp() {
  return readGitHubAppSettings().status === "configured";
}

/**
 * Where the bot writes to a repository: the repository with the bot's
 * token, which only GitHub requests see. Null when the bot can't write
 * there: no App, not installed, or suspended.
 */
export async function openGitHubBotWriter(
  repository: { owner: string; repo: string },
  signal?: AbortSignal,
): Promise<GitHubWriteTarget | null> {
  const settings = readGitHubAppSettings();
  if (settings.status !== "configured") return null;
  if (botClient?.appId !== settings.credentials.appId) {
    botClient = {
      appId: settings.credentials.appId,
      client: createGitHubAppClient({ credentials: settings.credentials }),
    };
  }
  const access = await botClient.client.repositoryAccess(repository, signal);
  if (access.status !== "ready") return null;
  return {
    owner: repository.owner,
    repo: repository.repo,
    token: access.token,
    ...(signal ? { signal } : {}),
  };
}
