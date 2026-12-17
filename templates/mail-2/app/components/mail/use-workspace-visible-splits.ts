import { useT } from "@agent-native/core/client/i18n";
import { useRef } from "react";

import {
  configuredInboxSplits,
  resolveInboxSplitId,
} from "../../../shared/configured-inbox-splits";
import type { InboxThreadsResult } from "../../../shared/inbox-threads";
import type { MailSplitConfiguration } from "../../../shared/mail-local-types";
import type { useMailLocalInbox } from "../../hooks/use-mail-local-inbox";
import { localizedSplitName } from "../../lib/split-display-name";
import {
  applyServerSplitCounts,
  type ServerSplitCount,
} from "./apply-server-split-counts";
import { getVisibleMailSplits } from "./mail-navigation-state";
import { splitFolderTooltip, splitOwnLabelIds } from "./split-folder-tooltip";
import type { InboxSplit } from "./types";

const DEFAULT_SPLITS: InboxSplit[] = [
  { id: "important", name: "Important" },
  { id: "other", name: "Other" },
];

export function useWorkspaceVisibleSplits({
  data,
  localFirstEnabled,
  remoteFolder,
  sampleMode,
  snapshot,
  splitId,
  selectedAccountEmail,
  hideEmptySplits,
  initialConfiguration,
  serverSplitCounts,
  localSplitDeltas,
}: {
  data: InboxThreadsResult | undefined;
  localFirstEnabled: boolean;
  remoteFolder: boolean;
  sampleMode: boolean;
  snapshot: ReturnType<typeof useMailLocalInbox>["snapshot"];
  splitId: string;
  selectedAccountEmail: string;
  hideEmptySplits: string[];
  initialConfiguration?: MailSplitConfiguration | undefined;
  serverSplitCounts?: readonly ServerSplitCount[] | undefined;
  localSplitDeltas?: ReadonlyMap<string, number> | undefined;
}) {
  const t = useT();
  const inboxSplits = data?.splits?.length ? data.splits : DEFAULT_SPLITS;
  const configured = localFirstEnabled && !remoteFolder && !sampleMode;
  const configuration =
    snapshot.configuration.settings.revision === 0 && initialConfiguration
      ? initialConfiguration
      : snapshot.configuration;
  const definitions = configured ? configuration.settings.splits : [];
  const autoLabels = configured ? configuration.autoLabels : undefined;
  const splits = (
    configured
      ? applyServerSplitCounts(
          configuredInboxSplits(configuration.settings, inboxSplits),
          serverSplitCounts,
          localSplitDeltas,
        )
      : inboxSplits
  ).map((split) => {
    const definition = definitions.find(
      (entry) => entry.externalId === split.id,
    );
    const name = localizedSplitName(split, t);
    return {
      ...split,
      name,
      ownLabelIds: splitOwnLabelIds(definition, autoLabels),
      ...splitFolderTooltip({
        splitId: split.id,
        splitName: name,
        definition,
        autoLabels,
        labels: configuration.labels,
        translate: t,
      }),
    };
  });
  const unified = splits.find((split) => split.id === "inbox");
  const allCount = configured
    ? applyServerSplitCounts(
        snapshot.inboxCount ? [{ id: "inbox", ...snapshot.inboxCount }] : [],
        serverSplitCounts,
        localSplitDeltas,
      ).at(0)
    : (unified ?? {
        total: splits.reduce((sum, split) => sum + (split.total ?? 0), 0),
        complete: splits.every((split) => split.complete !== false),
      });
  const activeSplitId = resolveInboxSplitId(splitId, splits, definitions);
  const splitVisibility = useRef({
    account: selectedAccountEmail,
    values: new Map<string, boolean>(),
  });
  if (splitVisibility.current.account !== selectedAccountEmail) {
    splitVisibility.current = {
      account: selectedAccountEmail,
      values: new Map(),
    };
  }
  const configuredHiddenSplits = definitions
    .filter((split) => split.hideWhenEmpty)
    .map((split) => split.externalId);
  const visibleSplits = getVisibleMailSplits(
    splits,
    [...hideEmptySplits, ...configuredHiddenSplits],
    {
      selectedId: activeSplitId,
      countsIncomplete:
        data?.source === "gmail" && data.sync?.coverage !== "complete",
      lastVisibility: splitVisibility.current.values,
      unseenVisible: !(configured && snapshot.initialSyncComplete),
    },
  );

  return {
    splits,
    activeSplitId,
    visibleSplits,
    allCount: allCount && {
      total: allCount.total ?? 0,
      complete: allCount.complete !== false,
    },
  };
}
