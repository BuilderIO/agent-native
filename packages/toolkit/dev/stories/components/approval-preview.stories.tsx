import type { Meta, StoryObj } from "@storybook/react";

import { AgentApprovalCard } from "../../../src/app/chat/chat/agent-approval-card.js";

const meta = {
  title: "Components/Approval Preview Verification",
  component: AgentApprovalCard,
  args: {
    toolName: "resources",
    question:
      "Write this to the shared organization file LEARNINGS.md?\nAudience: stored in the active organization's shared resource scope, but hidden from normal workspace listings.\nVisibility: temporary agent scratch, hidden from normal workspace listings. New files and existing workspace files expire after 24 hours; an existing scratch file keeps its current expiry.\n\nExact content that will be stored:\n# Learnings\n\n- Intake goes to the Ops board\n- Line  with  spaces\n\n(End of content.)",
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
