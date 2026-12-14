import type { Meta, StoryObj } from "@storybook/react";

import { AgentApprovalCard } from "../../../src/app/chat/chat/agent-approval-card.js";

const meta = {
  title: "Feedback/Shared learning approval",
  component: AgentApprovalCard,
  args: {
    toolName: "resources",
    question: [
      "Write this to the shared organization file LEARNINGS.md?",
      "Audience: the active organization. Every member of the active organization can see this.",
      "",
      "Exact content that will be stored:",
      "# Learnings",
      "",
      "- Intake goes to the Ops board",
      "- Line  with  spaces",
      "",
      "(End of content.)",
    ].join("\n"),
    approveLabel: "Approve",
    denyLabel: "Deny",
    moreOptionsLabel: "More options",
    alwaysAllowLabel: "Always allow",
    onApprove: () => {},
    onDeny: () => {},
  },
} satisfies Meta<typeof AgentApprovalCard>;

export default meta;
type Story = StoryObj<typeof meta>;
export const SharedLearnings: Story = {};
