import { getRequestContext } from "@agent-native/core/server";
import { defineMachine } from "@agent-native/core/state-machine";

import { modStatusSchema, type ModStoreSummary } from "./mod-store.js";

export type ModStoreViewer = { email: string; workspaceId: string };

export function readModStoreViewer(): ModStoreViewer | undefined {
  const context = getRequestContext();
  const email = context?.userEmail?.trim().toLowerCase();
  if (
    !email ||
    context?.authCapability ||
    context?.agentRunAnonymous ||
    context?.verifiedServiceIdentity ||
    context?.a2aIdentityAssurance
  ) {
    return undefined;
  }
  return { email, workspaceId: context?.orgId ?? "personal" };
}

export function modStorePermissions({
  email,
  qa,
  publishers,
  reviewers,
}: {
  email: string;
  qa: boolean;
  publishers: readonly string[];
  reviewers: readonly string[];
}) {
  const hasEmail = (emails: readonly string[]) =>
    emails.some((candidate) => candidate.trim().toLowerCase() === email);

  const enabled = process.env.AGENT_NATIVE_MODS === "on";
  const canReview =
    enabled && email.endsWith("@builder.io") && hasEmail(reviewers);
  const canPublish = enabled && qa && hasEmail(publishers);

  return { available: enabled && (qa || canReview), canPublish, canReview };
}

export const modReview = defineMachine({
  id: "mod-store-review",
  states: modStatusSchema.options,
  initial: "draft",
  terminal: ["revoked"],
  transitions: {
    submit: { from: ["draft", "rejected"], to: "reviewing" },
    reject: { from: ["reviewing"], to: "rejected" },
    confirmRejection: { from: ["rejected"], to: "rejected" },
    approve: { from: ["reviewing"], to: "approved" },
    revoke: { from: ["approved"], to: "revoked" },
  },
});

export function canInstallMod(
  status: ModStoreSummary<unknown>["status"],
  visibility: string,
  owner: boolean,
) {
  return (
    status !== "revoked" &&
    (owner || (status === "approved" && visibility === "store"))
  );
}
