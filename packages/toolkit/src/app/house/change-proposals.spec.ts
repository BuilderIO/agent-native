import { describe, expect, it } from "vitest";

import {
  type ChangeProposalStatus,
  type DecideChangeProposalsOptions,
  decideChangeProposals,
  proposalIdempotencyKey,
} from "./change-proposals";

type Proposal = { id: string; title: string };

function memoryStore(ids: string[], failing: string[] = []) {
  const status = new Map<string, ChangeProposalStatus>(
    ids.map((id) => [id, "pending"]),
  );
  const applied: string[] = [];
  const keys: string[] = [];
  const options: Omit<
    DecideChangeProposalsOptions<Proposal>,
    "ids" | "decision"
  > = {
    claim: async (id, next) => {
      const current = status.get(id) ?? null;
      if (current !== "pending") return { claimed: false, status: current };
      status.set(id, next);
      return { claimed: true, proposal: { id, title: `Task ${id}` } };
    },
    apply: async (proposal, key) => {
      if (failing.includes(proposal.id)) throw new Error("write failed");
      applied.push(proposal.id);
      keys.push(key);
      return { appliedId: `issue-${proposal.id}` };
    },
    markApplied: async () => {},
    release: async (id) => {
      status.set(id, "pending");
    },
  };
  return { status, applied, keys, options };
}

describe("decideChangeProposals", () => {
  it("applies an accepted proposal once, even when accepted twice", async () => {
    const store = memoryStore(["a", "b"]);
    const first = await decideChangeProposals({
      ...store.options,
      ids: ["a", "b", "a"],
      decision: "accept",
    });
    const second = await decideChangeProposals({
      ...store.options,
      ids: ["a"],
      decision: "accept",
    });

    expect(store.applied).toEqual(["a", "b"]);
    expect(store.keys).toEqual([
      proposalIdempotencyKey("a"),
      proposalIdempotencyKey("b"),
    ]);
    expect(first.map((o) => o.result)).toEqual(["accepted", "accepted"]);
    expect(second).toEqual([
      { id: "a", result: "skipped", status: "accepted" },
    ]);
  });

  it("returns a failed proposal to pending and keeps deciding the rest", async () => {
    const store = memoryStore(["a", "b"], ["a"]);
    const outcomes = await decideChangeProposals({
      ...store.options,
      ids: ["a", "b"],
      decision: "accept",
    });

    expect(outcomes[0]).toEqual({
      id: "a",
      result: "failed",
      error: "write failed",
    });
    expect(outcomes[1]?.result).toBe("accepted");
    expect(store.status.get("a")).toBe("pending");
  });

  it("rejects without applying and reports unknown ids", async () => {
    const store = memoryStore(["a"]);
    const outcomes = await decideChangeProposals({
      ...store.options,
      ids: ["a", "missing"],
      decision: "reject",
    });

    expect(store.applied).toEqual([]);
    expect(outcomes).toEqual([
      { id: "a", result: "rejected" },
      { id: "missing", result: "skipped", status: null },
    ]);
  });

  it("leaves every proposal pending when the batch is not approved", async () => {
    const store = memoryStore(["a", "b"]);
    const outcomes = await decideChangeProposals({
      ...store.options,
      ids: ["a", "b"],
      decision: "accept",
      approveBatch: async () => false,
    });

    expect(store.applied).toEqual([]);
    expect([...store.status.values()]).toEqual(["pending", "pending"]);
    expect(outcomes.every((o) => o.result === "skipped")).toBe(true);
  });
});
