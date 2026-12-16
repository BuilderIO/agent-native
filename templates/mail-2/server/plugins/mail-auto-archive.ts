import {
  registerRecurringSweepHandler,
  runWithRequestContext,
} from "@agent-native/core/server";

import {
  AUTO_ARCHIVE_FAILURE_RETRY_MS,
  AUTO_ARCHIVE_INTERVAL_MS,
  reconcileAutoArchiveWrites,
  runAutoArchiveRule,
} from "../lib/mail-auto-archive-engine.js";
import {
  claimAutoArchiveRule,
  listAccountsWithUnsettledAutoArchiveWrites,
  listDueAutoArchiveRules,
  pruneAutoArchiveHistory,
  releaseAutoArchiveRule,
} from "../lib/mail-auto-archive-store.js";
import { ensureMail2Database } from "../lib/mail2-database.js";

const MAX_RULES_PER_SWEEP = 5;
const MAX_ACCOUNTS_PER_SWEEP = 10;
const SWEEP_MARGIN_MS = 15_000;
const PRUNE_INTERVAL_MS = 24 * 60 * 60 * 1000;
let lastPruneAt = 0;
let unregisterSweepHandler: (() => void) | undefined;

export default function registerMailAutoArchive(): void {
  unregisterSweepHandler ??= registerRecurringSweepHandler(
    "mail2-auto-archive",
    async ({ signal, deadlineAt }) => {
      await ensureMail2Database();
      const now = Date.now();
      if (now - lastPruneAt >= PRUNE_INTERVAL_MS) {
        lastPruneAt = now;
        try {
          await pruneAutoArchiveHistory(now);
        } catch (error) {
          lastPruneAt = 0;
          throw error;
        }
      }
      const failures: unknown[] = [];
      // Queued archives and undos finish even when the rule has since been
      // turned off or deleted, and with the app closed.
      for (const {
        ownerEmail,
        accountEmail,
        orgId,
      } of await listAccountsWithUnsettledAutoArchiveWrites(
        now,
        MAX_ACCOUNTS_PER_SWEEP,
      )) {
        if (signal?.aborted || Date.now() >= deadlineAt - SWEEP_MARGIN_MS)
          break;
        try {
          await runWithRequestContext(
            {
              userEmail: ownerEmail,
              ...(orgId !== null && orgId !== undefined ? { orgId } : {}),
            },
            () =>
              reconcileAutoArchiveWrites(ownerEmail, accountEmail, orgId, {
                ...(signal !== undefined ? { signal } : {}),
                deadlineAt: deadlineAt - SWEEP_MARGIN_MS,
              }),
          );
        } catch (error) {
          failures.push(error);
        }
      }
      for (const rule of await listDueAutoArchiveRules(
        now,
        MAX_RULES_PER_SWEEP,
      )) {
        if (signal?.aborted || Date.now() >= deadlineAt - SWEEP_MARGIN_MS)
          break;
        const claimId = await claimAutoArchiveRule(rule);
        if (!claimId) continue;
        let nextRunAt = Date.now() + AUTO_ARCHIVE_FAILURE_RETRY_MS;
        try {
          const { ok } = await runWithRequestContext(
            {
              userEmail: rule.ownerEmail,
              ...(rule.orgId != null ? { orgId: rule.orgId } : {}),
            },
            () =>
              runAutoArchiveRule(rule, "schedule", {
                ...(signal !== undefined ? { signal } : {}),
                deadlineAt: deadlineAt - SWEEP_MARGIN_MS,
              }),
          );
          if (ok) nextRunAt = Date.now() + AUTO_ARCHIVE_INTERVAL_MS;
        } catch (error) {
          failures.push(error);
        } finally {
          await releaseAutoArchiveRule(rule, claimId, nextRunAt);
        }
      }
      if (failures.length > 0) {
        throw new AggregateError(failures, "Auto Archive sweep incomplete");
      }
    },
  );
}
