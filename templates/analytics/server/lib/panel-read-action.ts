import { fail } from "@agent-native/core";
import {
  resolveToolMaxResultChars,
  type ActionRunContext,
} from "@agent-native/core/action";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server";
import { captureException } from "@agent-native/core/tracking";
import { z } from "zod";

import { outsideAgentIdentity } from "./bigquery-agent-budget";
import {
  createOutsideAgentBigQueryCall,
  failForOutsideAgentRefusal,
  outsideAgentBigQueryReportSchema,
  outsideAgentCallReportOf,
  outsideAgentRefusalReport,
  reportOutsideAgentBigQueryCall,
  type OutsideAgentBigQueryReport,
} from "./bigquery-agent-calls";
import {
  isOutsideAgentCaller,
  OutsideAgentBigQueryRefusalError,
  withOutsideAgentBigQueryGate,
} from "./bigquery-agent-context";
import { PanelCaptureError } from "./panel-capture";

const PANEL_READ_BUDGET_MS = 45_000;
const RESULT_MARGIN_CHARS = 1_000;

export const panelReadBudgetSchema = outsideAgentBigQueryReportSchema.extend({
  provisional: z.boolean(),
});
export type PanelReadBudget = z.infer<typeof panelReadBudgetSchema>;

function budgetReceipt(
  report: OutsideAgentBigQueryReport,
  provisional = false,
): PanelReadBudget {
  return {
    ...report,
    provisional:
      provisional ||
      report.thisCall.stillReservedUsd > 0 ||
      report.jobs.some((job) => job.state === "reserved"),
  };
}

export interface PanelReadContext {
  email: string;
  orgId: string | null;
  timeoutMs: number;
  maxChars: number;
  signal?: AbortSignal;
}

export async function runBudgetedPanelRead<T extends object>(args: {
  route: string;
  actionContext: ActionRunContext | undefined;
  maxResultChars: number;
  messages: { signedOut: string; cancelled: string; failed: string };
  failedCode: string;
  read: (ctx: PanelReadContext) => Promise<T>;
  fit: (value: T, maxChars: number) => T;
  track: (value: T) => void;
}): Promise<T & { bigQueryBudget?: PanelReadBudget }> {
  const { actionContext } = args;
  const email = getRequestUserEmail();
  if (!email) {
    fail(args.messages.signedOut, {
      errorCode: "unauthenticated",
      statusCode: 401,
    });
  }
  const orgId = getRequestOrgId() || null;
  const call = isOutsideAgentCaller(actionContext?.caller)
    ? createOutsideAgentBigQueryCall({
        identity: outsideAgentIdentity(email, orgId),
        source: args.route,
        reservation: "dry-run",
        leaseMs: PANEL_READ_BUDGET_MS + 60_000,
      })
    : null;
  const maxChars =
    actionContext?.maxResultChars ??
    resolveToolMaxResultChars({ maxResultChars: args.maxResultChars });
  let completedBudget: OutsideAgentBigQueryReport | undefined;
  try {
    const readPanel = () =>
      args.read({
        email,
        orgId,
        timeoutMs: PANEL_READ_BUDGET_MS,
        maxChars: maxChars - RESULT_MARGIN_CHARS,
        ...(actionContext?.signal ? { signal: actionContext.signal } : {}),
      });
    const read = await reportOutsideAgentBigQueryCall(call, async () => {
      if (!call) return readPanel();
      try {
        return await withOutsideAgentBigQueryGate(call.gate, readPanel);
      } catch (error) {
        throw call.gate.summary().refusal ?? error;
      }
    });
    const { bigQueryBudget: reportedBudget, ...value } = read;
    const report = call ? (reportedBudget ?? (await call.report())) : undefined;
    completedBudget = report;
    const bigQueryBudget = report ? budgetReceipt(report) : undefined;
    const result = bigQueryBudget
      ? {
          ...args.fit(
            value as T,
            maxChars -
              RESULT_MARGIN_CHARS -
              JSON.stringify({ bigQueryBudget }, null, 2).length,
          ),
          bigQueryBudget,
        }
      : (value as T);
    try {
      args.track(result);
    } catch (error) {
      if (!call) throw error;
      captureException(error, {
        route: args.route,
        tags: { stage: "success_tracking" },
        level: "warning",
        handled: true,
      });
    }
    return result;
  } catch (error) {
    if (error instanceof OutsideAgentBigQueryRefusalError) {
      failForOutsideAgentRefusal(error, {
        bigQueryBudget: budgetReceipt(outsideAgentRefusalReport(error)),
      });
    }
    if (error instanceof PanelCaptureError) {
      const cancelled =
        call !== null &&
        error.errorCode === "query_timed_out" &&
        actionContext?.signal?.aborted === true;
      const bigQueryBudget = outsideAgentCallReportOf(error) ?? completedBudget;
      fail(cancelled ? args.messages.cancelled : error.message, {
        errorCode: cancelled ? "query_cancelled" : error.errorCode,
        statusCode: cancelled ? 499 : error.statusCode,
        ...(bigQueryBudget
          ? {
              details: {
                bigQueryBudget: budgetReceipt(
                  bigQueryBudget,
                  error.errorCode === "query_timed_out",
                ),
              },
            }
          : {}),
      });
    }
    const bigQueryBudget = outsideAgentCallReportOf(error) ?? completedBudget;
    if (bigQueryBudget) {
      captureException(error, {
        route: args.route,
        tags: { stage: "capture_result" },
        handled: true,
      });
      fail(args.messages.failed, {
        errorCode: args.failedCode,
        statusCode: 500,
        details: { bigQueryBudget: budgetReceipt(bigQueryBudget) },
      });
    }
    throw error;
  }
}
