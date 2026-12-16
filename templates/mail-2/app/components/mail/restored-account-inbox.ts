import { hashKey, type QueryKey } from "@tanstack/react-query";

import type { InboxThreadsResult } from "../../../shared/inbox-threads";

export function restoredAccountInbox(
  previous: InboxThreadsResult | undefined,
  previousKey: QueryKey | undefined,
  currentKey: QueryKey,
): InboxThreadsResult | undefined {
  if (!previous || !previousKey) return undefined;
  const [, , previousParams] = previousKey;
  const [, , currentParams] = currentKey;
  if (!isParams(previousParams) || !isParams(currentParams)) return undefined;
  const { accountEmail, ...rest } = currentParams;
  if (typeof accountEmail !== "string" || "accountEmail" in previousParams)
    return undefined;
  if (
    previous.source !== "gmail" ||
    previous.connection.status !== "connected" ||
    previous.connection.accountEmail.trim().toLowerCase() !==
      accountEmail.trim().toLowerCase()
  )
    return undefined;
  const unnamedKey = currentKey.map((part, index) =>
    index === 2 ? rest : part,
  );
  return hashKey(unnamedKey) === hashKey(previousKey) ? previous : undefined;
}

function isParams(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
