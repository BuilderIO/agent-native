import {
  resolveCurrentRequestStateTab,
  withAuthorizedAgentNavigation,
  writeAppStateForCurrentTab,
} from "@agent-native/core/application-state";

import { isHumanGithubMailQuestion } from "../../shared/mail-filter-proposal.js";
import type { MailSplitSettings } from "../../shared/mail-local-types.js";
import { readLastUsedMailAccount } from "./mail-last-account.js";
import { readMailSplitSettings } from "./mail-split-settings.js";

export function findGithubSplit(settings: MailSplitSettings) {
  const candidates = settings.splits.filter(
    (split) =>
      !split.isDisabled &&
      split.type === "custom" &&
      (/\bgithub\b/i.test(split.name) || /\bgithub\.com\b/i.test(split.query)),
  );
  return (
    candidates.find((split) => /^github$/i.test(split.name.trim())) ??
    candidates.find(
      (split) =>
        split.aiPrompt && /\b(?:human|people|person)\b/i.test(split.aiPrompt),
    ) ??
    candidates[0]
  );
}

export async function navigateForHumanGithubQuestion(
  message: string,
  ownerEmail: string | null,
) {
  if (!ownerEmail || !isHumanGithubMailQuestion(message)) return;
  try {
    const [account, tab] = await Promise.all([
      readLastUsedMailAccount(ownerEmail),
      resolveCurrentRequestStateTab(),
    ]);
    if (!account.accountEmail || !tab.tabId) return;
    const settings = await readMailSplitSettings(
      ownerEmail,
      account.accountEmail,
    );
    const split = findGithubSplit(settings);
    if (!split) return;
    await writeAppStateForCurrentTab("mail-human-github-preview", {
      splitId: split.externalId,
      expiresAt: Date.now() + 60_000,
    });
    const path = `/home?${new URLSearchParams({ destination: "mail", split: split.externalId, humanSplit: split.externalId })}`;
    await withAuthorizedAgentNavigation(() =>
      writeAppStateForCurrentTab("navigate", {
        view: "mail",
        splitId: split.externalId,
        path,
        _writeId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      }),
    );
  } catch {}
}
