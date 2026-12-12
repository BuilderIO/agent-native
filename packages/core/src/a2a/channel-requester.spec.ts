import { describe, expect, it } from "vitest";

import {
  runWithRequestContext,
  type RequestContext,
} from "../server/request-context.js";
import {
  channelRequesterForOutgoingToken,
  isChannelAccountEmail,
  normalizeChannelRequesterEmail,
  verifiedChannelMemberOrgRole,
} from "./channel-requester.js";

type Incoming = NonNullable<RequestContext["integration"]>["incoming"];

function slackChannelContext(
  overrides: Partial<Incoming> = {},
  principalType: "user" | "service" = "service",
): RequestContext {
  return {
    userEmail: "integration@slack",
    orgId: "org-builder",
    integration: {
      taskId: "task-1",
      principalType,
      incoming: {
        platform: "slack",
        externalThreadId: "C1:1.0",
        text: "add a row",
        senderEmail: "Alice@Builder.io",
        senderVerified: true,
        actorTrust: { memberType: "member", verified: true },
        platformContext: {},
        ...overrides,
      } as Incoming,
    },
  };
}

const grant = {
  userEmail: "integration@slack",
  orgId: "org-builder",
  requesterEmail: "alice@builder.io",
};

describe("channel requester", () => {
  it("recognizes only a platform's shared integration account", () => {
    expect(isChannelAccountEmail("integration@slack")).toBe(true);
    expect(isChannelAccountEmail(" Integration@Slack ")).toBe(true);
    expect(isChannelAccountEmail("integration@slack.com")).toBe(false);
    expect(isChannelAccountEmail("alice@builder.io")).toBe(false);
    expect(isChannelAccountEmail(undefined)).toBe(false);
  });

  it("normalizes a requester and refuses channel accounts and malformed values", () => {
    expect(normalizeChannelRequesterEmail(" Alice@Builder.io ")).toBe(
      "alice@builder.io",
    );
    expect(normalizeChannelRequesterEmail("integration@slack")).toBeNull();
    expect(normalizeChannelRequesterEmail("no-at-sign")).toBeNull();
    expect(normalizeChannelRequesterEmail("a@b@c")).toBeNull();
    expect(normalizeChannelRequesterEmail("alice @builder.io")).toBeNull();
    expect(normalizeChannelRequesterEmail(42)).toBeNull();
  });

  it("names a verified Slack member who tagged the bot in a channel", async () => {
    await runWithRequestContext(slackChannelContext(), () => {
      expect(channelRequesterForOutgoingToken("integration@slack")).toBe(
        "alice@builder.io",
      );
      expect(channelRequesterForOutgoingToken("alice@builder.io")).toBe(
        undefined,
      );
    });
  });

  it.each([
    ["an unverified sender", { senderVerified: false }],
    [
      "a Slack guest",
      { actorTrust: { memberType: "guest" as const, verified: true } },
    ],
    [
      "unverified member status",
      { actorTrust: { memberType: "member" as const, verified: false } },
    ],
    ["no sender email", { senderEmail: undefined }],
  ])("names no one for %s", async (_label, overrides) => {
    await runWithRequestContext(slackChannelContext(overrides), () => {
      expect(channelRequesterForOutgoingToken("integration@slack")).toBe(
        undefined,
      );
    });
  });

  it("names no one when the run acts as the person, as in a DM", async () => {
    await runWithRequestContext(slackChannelContext({}, "user"), () => {
      expect(channelRequesterForOutgoingToken("integration@slack")).toBe(
        undefined,
      );
    });
  });

  it("passes on a verified grant so the next app checks it again", async () => {
    await runWithRequestContext(
      {
        userEmail: "integration@slack",
        orgId: "org-builder",
        verifiedChannelMember: grant,
      },
      () => {
        expect(channelRequesterForOutgoingToken("integration@slack")).toBe(
          "alice@builder.io",
        );
      },
    );
  });

  it("gives member role only for the granted account and org", async () => {
    expect(
      verifiedChannelMemberOrgRole("integration@slack", "org-builder"),
    ).toBeNull();
    await runWithRequestContext(
      {
        userEmail: "integration@slack",
        orgId: "org-builder",
        verifiedChannelMember: grant,
      },
      () => {
        expect(
          verifiedChannelMemberOrgRole("Integration@Slack", "org-builder"),
        ).toBe("member");
        expect(
          verifiedChannelMemberOrgRole("integration@slack", "org-other"),
        ).toBeNull();
        expect(
          verifiedChannelMemberOrgRole("alice@builder.io", "org-builder"),
        ).toBeNull();
      },
    );
    await runWithRequestContext(
      {
        userEmail: "integration@slack",
        orgId: "org-builder",
        orgScope: "personal",
        verifiedChannelMember: grant,
      },
      () => {
        expect(
          verifiedChannelMemberOrgRole("integration@slack", "org-builder"),
        ).toBeNull();
      },
    );
  });

  it("keeps the grant in nested runs only for the same account and org", async () => {
    await runWithRequestContext(
      {
        userEmail: "integration@slack",
        orgId: "org-builder",
        verifiedChannelMember: grant,
      },
      async () => {
        await runWithRequestContext(
          { userEmail: "integration@slack", orgId: "org-builder" },
          () => {
            expect(
              verifiedChannelMemberOrgRole("integration@slack", "org-builder"),
            ).toBe("member");
          },
        );
        await runWithRequestContext(
          { userEmail: "integration@slack", orgId: "org-other" },
          () => {
            expect(
              verifiedChannelMemberOrgRole("integration@slack", "org-other"),
            ).toBeNull();
          },
        );
      },
    );
  });
});
