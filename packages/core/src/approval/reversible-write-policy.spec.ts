import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const { getUserSetting, getAppConfig } = vi.hoisted(() => ({
  getUserSetting: vi.fn(),
  getAppConfig: vi.fn(() => ({ agent: { noApprovalsEmails: [] as string[] } })),
}));
vi.mock("../settings/user-settings.js", () => ({ getUserSetting }));
vi.mock("../app-config/index.js", () => ({ getAppConfig }));

import {
  actionCallIntent,
  createReversibleWriteApprovalPolicy,
  defineAction,
  isReversibleWriteInlineApprovalAction,
  isReversibleWriteNoApprovalsMode,
  preparedCallClearsReview,
  preparedCallNeedsApproval,
  reversibleWriteNeedsApproval,
} from "../action.js";

const EMAIL = "person@example.test";
const UNREADABLE = new Error("db unavailable");

type Stored = Record<string, unknown> | null | Error;

function storeSettings(noApprovals: Stored, askBefore: Stored): void {
  getUserSetting.mockImplementation(async (_email: string, key: string) => {
    const value =
      key === "no-approvals"
        ? noApprovals
        : key === "ask-before-reversible-writes"
          ? askBefore
          : null;
    if (value instanceof Error) throw value;
    return value;
  });
}

const reversibleWrite = defineAction({
  description: "Save a reversible setting.",
  schema: z.object({ id: z.string() }),
  userTurn: "direct",
  needsApproval: reversibleWriteNeedsApproval,
  run: async ({ id }) => ({ saved: id }),
});

const truthTable: Array<{
  name: string;
  noApprovals: Stored;
  askBefore: Stored;
  asks: boolean;
}> = [
  {
    name: "both unset (default)",
    noApprovals: null,
    askBefore: null,
    asks: false,
  },
  {
    name: "ask-before off",
    noApprovals: null,
    askBefore: { enabled: false },
    asks: false,
  },
  {
    name: "ask-before on",
    noApprovals: null,
    askBefore: { enabled: true },
    asks: true,
  },
  {
    name: "no-approvals on, ask-before unset",
    noApprovals: { enabled: true },
    askBefore: null,
    asks: false,
  },
  {
    name: "no-approvals on, ask-before off",
    noApprovals: { enabled: true },
    askBefore: { enabled: false },
    asks: false,
  },
  {
    name: "no-approvals on, ask-before on",
    noApprovals: { enabled: true },
    askBefore: { enabled: true },
    asks: false,
  },
  {
    name: "no-approvals turned on then off, ask-before unset",
    noApprovals: { enabled: false },
    askBefore: null,
    asks: false,
  },
  {
    name: "no-approvals turned on then off, ask-before off",
    noApprovals: { enabled: false },
    askBefore: { enabled: false },
    asks: false,
  },
  {
    name: "no-approvals turned on then off, ask-before on",
    noApprovals: { enabled: false },
    askBefore: { enabled: true },
    asks: true,
  },
  {
    name: "ask-before stored without enabled",
    noApprovals: null,
    askBefore: {},
    asks: true,
  },
  {
    name: "ask-before stored with a non-boolean enabled",
    noApprovals: null,
    askBefore: { enabled: "yes" },
    asks: true,
  },
  {
    name: "ask-before malformed, no-approvals on",
    noApprovals: { enabled: true },
    askBefore: {},
    asks: false,
  },
  {
    name: "ask-before unreadable",
    noApprovals: null,
    askBefore: UNREADABLE,
    asks: true,
  },
  {
    name: "ask-before unreadable, no-approvals on",
    noApprovals: { enabled: true },
    askBefore: UNREADABLE,
    asks: false,
  },
  {
    name: "ask-before on, no-approvals unreadable",
    noApprovals: UNREADABLE,
    askBefore: { enabled: true },
    asks: true,
  },
  {
    name: "ask-before unset, no-approvals unreadable",
    noApprovals: UNREADABLE,
    askBefore: null,
    asks: false,
  },
  {
    name: "both unreadable",
    noApprovals: UNREADABLE,
    askBefore: UNREADABLE,
    asks: true,
  },
];

describe("reversible-write approval policy", () => {
  beforeEach(() => {
    getUserSetting.mockReset();
    getAppConfig.mockReset();
    getAppConfig.mockReturnValue({ agent: { noApprovalsEmails: [] } });
  });

  it.each(truthTable)(
    "$name: asks is $asks",
    async ({ noApprovals, askBefore, asks }) => {
      storeSettings(noApprovals, askBefore);
      const prepared = await actionCallIntent(reversibleWrite, {
        id: "item-1",
      });
      if (!prepared.valid) throw new Error("invalid fixture call");

      expect(await isReversibleWriteNoApprovalsMode(EMAIL)).toBe(!asks);
      expect(
        await reversibleWriteNeedsApproval(
          { id: "item-1" },
          { userEmail: EMAIL },
        ),
      ).toBe(asks);
      expect(
        await createReversibleWriteApprovalPolicy()(
          { id: "item-1" },
          { userEmail: EMAIL },
        ),
      ).toBe(asks);
      for (const caller of ["mcp", "tool", "webmcp", "a2a", "http"] as const) {
        expect(
          await preparedCallNeedsApproval(reversibleWrite, prepared, {
            caller,
            userEmail: EMAIL,
          }),
        ).toBe(asks);
        expect(
          await preparedCallClearsReview(reversibleWrite, prepared, {
            caller,
            userEmail: EMAIL,
          }),
        ).toBe(!asks);
      }
    },
  );

  it("decides from ask-before alone when it is off", async () => {
    storeSettings({ enabled: false }, null);
    expect(await reversibleWriteNeedsApproval({}, { userEmail: EMAIL })).toBe(
      false,
    );
    expect(getUserSetting.mock.calls.map(([, key]) => key)).toEqual([
      "ask-before-reversible-writes",
    ]);
  });

  it("treats a config-listed no-approvals email as no-approvals on unless the stored setting turns it off", async () => {
    getAppConfig.mockReturnValue({
      agent: { noApprovalsEmails: [" Person@Example.Test "] },
    });

    storeSettings(null, { enabled: true });
    expect(await reversibleWriteNeedsApproval({}, { userEmail: EMAIL })).toBe(
      false,
    );

    storeSettings({ enabled: false }, { enabled: true });
    expect(await reversibleWriteNeedsApproval({}, { userEmail: EMAIL })).toBe(
      true,
    );
  });

  it("asks without reading a setting when the email is absent", async () => {
    storeSettings({ enabled: true }, { enabled: false });
    expect(await isReversibleWriteNoApprovalsMode(undefined)).toBe(false);
    expect(await isReversibleWriteNoApprovalsMode("")).toBe(false);
    expect(await reversibleWriteNeedsApproval({}, {})).toBe(true);
    expect(await reversibleWriteNeedsApproval({})).toBe(true);
    expect(await createReversibleWriteApprovalPolicy()({}, {})).toBe(true);
    expect(getUserSetting).not.toHaveBeenCalled();
  });

  it("consults the per-call condition only when the rule would ask", async () => {
    const shouldAsk = vi.fn((args: { risky: boolean }) => args.risky);
    const policy = createReversibleWriteApprovalPolicy(shouldAsk);

    storeSettings(null, null);
    expect(await policy({ risky: true }, { userEmail: EMAIL })).toBe(false);
    storeSettings({ enabled: true }, { enabled: true });
    expect(await policy({ risky: true }, { userEmail: EMAIL })).toBe(false);
    expect(shouldAsk).not.toHaveBeenCalled();

    storeSettings(null, { enabled: true });
    expect(await policy({ risky: true }, { userEmail: EMAIL })).toBe(true);
    expect(await policy({ risky: false }, { userEmail: EMAIL })).toBe(false);
    expect(shouldAsk).toHaveBeenCalledTimes(2);
  });

  it("marks reversible-write actions for inline MCP form approval, never review-page approval", () => {
    expect(isReversibleWriteInlineApprovalAction(reversibleWrite)).toBe(true);

    const conditional = defineAction({
      description: "Conditional reversible write.",
      schema: z.object({ risky: z.boolean() }),
      userTurn: "direct",
      needsApproval: createReversibleWriteApprovalPolicy(
        (args: { risky: boolean }) => args.risky,
      ),
      run: async () => ({ ok: true }),
    });
    expect(isReversibleWriteInlineApprovalAction(conditional)).toBe(true);

    const approvalOnly = defineAction({
      description: "Send externally.",
      schema: z.object({}),
      userTurn: "approval",
      needsApproval: reversibleWriteNeedsApproval,
      run: async () => ({ ok: true }),
    });
    expect(isReversibleWriteInlineApprovalAction(approvalOnly)).toBe(false);
  });
});
