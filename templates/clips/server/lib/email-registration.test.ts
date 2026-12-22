import {
  defineTransactionalEmail,
  getTransactionalEmail,
  listTransactionalEmails,
  resetTransactionalEmailRegistry,
} from "@agent-native/core/email-catalog";
import { beforeEach, describe, expect, it } from "vitest";

import { registerClipsEmails } from "./emails.js";
import {
  CLIPS_FIRST_VIEW_EMAIL_ID,
  CLIPS_MONTHLY_RECAP_EMAIL_ID,
} from "./transactional-email-templates.js";

describe("Clips transactional email registration", () => {
  beforeEach(() => {
    resetTransactionalEmailRegistry();
  });

  it("retries the catalog after a failed registration", () => {
    defineTransactionalEmail({
      id: CLIPS_FIRST_VIEW_EMAIL_ID,
      name: "stale definition",
      app: "other-app",
      trigger: "trigger",
      recipient: "recipient",
      recipientLabel: "Recipient",
      sender: "sender",
      senderLabel: "Sender",
      preview: () => ({ subject: "stale", html: "", text: "" }),
    });

    expect(() => registerClipsEmails()).toThrow(/owned by "other-app"/);
    expect(
      listTransactionalEmails()
        .filter((email) => email.id.startsWith("clips."))
        .map((email) => email.id),
    ).toEqual([CLIPS_FIRST_VIEW_EMAIL_ID]);

    resetTransactionalEmailRegistry();
    defineTransactionalEmail({
      id: "clips.removed-definition",
      name: "Removed definition",
      app: "clips",
      trigger: "trigger",
      recipient: "recipient",
      recipientLabel: "Recipient",
      sender: "sender",
      senderLabel: "Sender",
      preview: () => ({ subject: "removed", html: "", text: "" }),
    });
    expect(() => registerClipsEmails()).not.toThrow();
    expect(() => registerClipsEmails()).not.toThrow();

    expect(getTransactionalEmail("clips.removed-definition")).toBeUndefined();
    // oracle-change: Clips' own access-request email was removed; Core's access-requested email replaces it.
    expect(
      listTransactionalEmails().filter((email) =>
        email.id.startsWith("clips."),
      ),
    ).toHaveLength(9);
  });

  it("previews a monthly recap whose agent breakdown sums to the top clip's sessions", () => {
    registerClipsEmails();
    const preview = getTransactionalEmail(
      CLIPS_MONTHLY_RECAP_EMAIL_ID,
    )?.preview();

    expect(preview?.html).toContain("agents read them in 7 sessions");
    expect(preview?.html).not.toContain("7 agents read");
    expect(preview?.html).toContain(
      "3 from Claude Code \u00b7 1 unnamed (no agent name or recognized app)",
    );
    expect(preview?.html).not.toContain("unidentified");
  });
});
