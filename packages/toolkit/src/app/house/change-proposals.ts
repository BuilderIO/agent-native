import { z } from "zod";

export const changeProposalStatusSchema = z.enum([
  "pending",
  "accepted",
  "rejected",
]);
export type ChangeProposalStatus = z.infer<typeof changeProposalStatusSchema>;

export const changeProposalDecisionSchema = z.enum(["accept", "reject"]);
export type ChangeProposalDecision = z.infer<
  typeof changeProposalDecisionSchema
>;

export const EVIDENCE_QUOTE_MAX = 200;

export const evidenceQuoteSchema = z
  .string()
  .trim()
  .min(1)
  .max(EVIDENCE_QUOTE_MAX);

export function canDecide(status: ChangeProposalStatus): boolean {
  return status === "pending";
}

export function canRevise(status: ChangeProposalStatus): boolean {
  return status === "pending";
}

export function decisionStatus(
  decision: ChangeProposalDecision,
): Exclude<ChangeProposalStatus, "pending"> {
  return decision === "accept" ? "accepted" : "rejected";
}

export function proposalIdempotencyKey(proposalId: string): string {
  return `proposal:${proposalId}`;
}

export const changeProposalUndoSchema = z.object({
  action: z.string().min(1),
  args: z.record(z.string(), z.unknown()).optional(),
  label: z.string().optional(),
});
export type ChangeProposalUndo = z.infer<typeof changeProposalUndoSchema>;

export type ChangeProposalApplied = {
  appliedId: string | null;
  undo?: ChangeProposalUndo;
};

export type ChangeProposalOutcome =
  | {
      id: string;
      result: "accepted";
      appliedId: string | null;
      undo?: ChangeProposalUndo;
    }
  | { id: string; result: "rejected" }
  | { id: string; result: "skipped"; status: ChangeProposalStatus | null }
  | { id: string; result: "failed"; error: string };

export interface DecideChangeProposalsOptions<P> {
  ids: readonly string[];
  decision: ChangeProposalDecision;
  claim: (
    id: string,
    status: Exclude<ChangeProposalStatus, "pending">,
  ) => Promise<
    | { claimed: true; proposal: P }
    | { claimed: false; status: ChangeProposalStatus | null }
  >;
  apply: (
    proposal: P,
    idempotencyKey: string,
  ) => Promise<ChangeProposalApplied>;
  markApplied: (id: string, appliedId: string | null) => Promise<void>;
  release: (id: string) => Promise<void>;
  approveBatch?: (ids: readonly string[]) => Promise<boolean>;
}

export async function decideChangeProposals<P>(
  options: DecideChangeProposalsOptions<P>,
): Promise<ChangeProposalOutcome[]> {
  const status = decisionStatus(options.decision);
  const ids = [...new Set(options.ids)];
  if (
    status === "accepted" &&
    ids.length > 1 &&
    options.approveBatch &&
    !(await options.approveBatch(ids))
  ) {
    return ids.map((id) => ({ id, result: "skipped", status: "pending" }));
  }
  const outcomes: ChangeProposalOutcome[] = [];
  for (const id of ids) {
    const claim = await options.claim(id, status);
    if (!claim.claimed) {
      outcomes.push({ id, result: "skipped", status: claim.status });
      continue;
    }
    if (status === "rejected") {
      outcomes.push({ id, result: "rejected" });
      continue;
    }
    let applied: ChangeProposalApplied;
    try {
      applied = await options.apply(claim.proposal, proposalIdempotencyKey(id));
    } catch (error) {
      await options.release(id);
      outcomes.push({
        id,
        result: "failed",
        error: error instanceof Error ? error.message : String(error),
      });
      continue;
    }
    await options.markApplied(id, applied.appliedId);
    outcomes.push({
      id,
      result: "accepted",
      appliedId: applied.appliedId,
      ...(applied.undo ? { undo: applied.undo } : {}),
    });
  }
  return outcomes;
}

export const changeProposalOutcomeSchema = z.discriminatedUnion("result", [
  z.object({
    id: z.string(),
    result: z.literal("accepted"),
    appliedId: z.string().nullable(),
    undo: changeProposalUndoSchema.optional(),
  }),
  z.object({ id: z.string(), result: z.literal("rejected") }),
  z.object({
    id: z.string(),
    result: z.literal("skipped"),
    status: changeProposalStatusSchema.nullable(),
  }),
  z.object({ id: z.string(), result: z.literal("failed"), error: z.string() }),
]);

export function countChangeProposals(
  proposals: ReadonlyArray<{ kind: string }>,
): { created: number; changed: number } {
  const created = proposals.filter((p) => p.kind === "create").length;
  return { created, changed: proposals.length - created };
}

export function pendingChangeProposals<
  T extends { status: ChangeProposalStatus },
>(proposals: readonly T[]): T[] {
  return proposals.filter((p) => p.status === "pending");
}
