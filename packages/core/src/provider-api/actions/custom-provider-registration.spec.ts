import { expect, it } from "vitest";

import type { ActionEntry } from "../../agent/production-agent.js";
import { describeA2AApproval } from "../../server/agent-chat/action-filters-a2a.js";
import { createCustomProviderRegistrationAction } from "./custom-provider-registration.js";

it("refuses full-app panels", () => {
  expect(createCustomProviderRegistrationAction().requiresSignedInBrowser).toBe(
    true,
  );
});

it("asks a person before saving, and names the address and keys", async () => {
  const action = createCustomProviderRegistrationAction();
  const upsert = {
    operation: "upsert" as const,
    id: "my-api",
    label: "My API",
    baseUrl: "https://api.example.test/v1",
    auth: {
      type: "basic" as const,
      usernameKey: "MY_USER",
      passwordKey: "MY_PASSWORD",
    },
    allowedHostSuffixes: ["files.example.test"],
    scope: "user" as const,
  };
  const needsApproval = action.needsApproval as (
    args: unknown,
  ) => boolean | Promise<boolean>;

  expect(action.allowPersistentApproval).toBe(false);
  expect(action.approvalProof).toBe("review-page");
  expect(await needsApproval(upsert)).toBe(true);
  for (const operation of ["list", "get", "delete"]) {
    expect(await needsApproval({ ...upsert, operation })).toBe(false);
  }
  const question =
    "Send the keys MY_USER and MY_PASSWORD to https://api.example.test and any address under files.example.test?";
  expect(action.approvalLabel?.(upsert)).toBe(question);
  expect(await action.approvalNotice?.(upsert, { askedAt: 0 })).toBe(question);
  expect(
    await describeA2AApproval(
      {
        id: "approval-1",
        taskId: "task-1",
        ownerEmail: "owner@example.test",
        tool: "provider-api-register",
        input: upsert,
        approvalKey: "key",
        callId: "call-1",
      },
      { actions: { "provider-api-register": action as ActionEntry } },
    ),
  ).toBe(question);
  expect(() =>
    action.approvalLabel?.({
      ...upsert,
      auth: { ...upsert.auth, usernameKey: "MY_USER\n\n" },
    }),
  ).toThrow(/invisible characters/);
  expect(action.approvalLabel?.({ ...upsert, auth: { type: "none" } })).toMatch(
    /without a key/,
  );
});
