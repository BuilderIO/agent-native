import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";

import {
  Conversation,
  ConversationActivity,
  ConversationActivityTarget,
  ConversationAnswers,
  ConversationGreeting,
  ConversationMessage,
  ConversationMessageBody,
  ConversationQuestion,
  ConversationQuestionFooter,
  ConversationTitle,
} from "../../../src/ui/base-ui/conversation.js";
import {
  exampleDeploymentId,
  searchCheckoutQuery,
} from "./conversation-fixture.js";
import {
  ConversationActivityPreview,
  ConversationPreview,
} from "./conversation-preview.js";
import guide from "./conversation.docs.md?raw";

const meta = {
  title: "Patterns/Conversation",
  component: ConversationPreview,
  subcomponents: {
    Conversation,
    ConversationTitle,
    ConversationGreeting,
    ConversationMessage,
    ConversationMessageBody,
    ConversationActivity,
    ConversationActivityTarget,
    ConversationQuestion,
    ConversationQuestionFooter,
    ConversationAnswers,
  },
  parameters: {
    layout: "fullscreen",
    stage: "editor",
    docs: { description: { component: guide } },
  },
  render: ({ scenario }) => (
    <ConversationPreview key={scenario} scenario={scenario} />
  ),
  args: { scenario: "complete" },
} satisfies Meta<typeof ConversationPreview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Complete: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    const work = await canvas.findByRole("button", { name: /^Worked/ });
    await userEvent.click(work);
    await expect(work).toHaveAttribute("aria-expanded", "true");
    const search = await canvas.findByRole("button", {
      name: /Searched 1 query/,
    });
    await userEvent.click(search);
    await expect(search).toHaveAttribute("aria-expanded", "true");
    const detailsId = search.getAttribute("aria-controls");
    const details = detailsId
      ? canvasElement.ownerDocument.getElementById(detailsId)
      : null;
    if (!details) throw new Error("The expanded search has no details");
    await expect(
      within(details).getByText(searchCheckoutQuery, { selector: "q" }),
    ).toBeVisible();
    await userEvent.click(work);
    await expect(work).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(canvas.getByRole("button", { name: "Reply" }));
    await waitFor(() =>
      expect(
        canvasElement.querySelector('[contenteditable="true"]'),
      ).toHaveFocus(),
    );
  },
};
export const Working: Story = {
  args: { scenario: "working" },
  play: async ({ canvas, userEvent }) => {
    const work = await canvas.findByRole("button", {
      name: /Checking the latest checkout results/,
    });
    await userEvent.click(work);
    await expect(work).toHaveAttribute("aria-expanded", "true");
    await expect(
      await canvas.findByText("Safari · checkout retry"),
    ).toBeVisible();
    await userEvent.click(work);
    await expect(work).toHaveAttribute("aria-expanded", "false");
  },
};
export const Empty: Story = { args: { scenario: "empty" } };
export const RepeatedTimeouts: Story = {
  args: { scenario: "failed" },
  play: async ({ canvas, userEvent }) => {
    const history = await canvas.findByRole("button", {
      name: "Timeout history",
    });
    await userEvent.click(history);
    await expect(history).toHaveAttribute("aria-expanded", "true");
    await expect(
      await canvas.findAllByText("Timed out", { exact: true }),
    ).toHaveLength(2);
    await userEvent.click(history);
    await expect(history).toHaveAttribute("aria-expanded", "false");
  },
};
export const Question: Story = {
  args: { scenario: "question" },
  play: async ({ canvas, userEvent }) => {
    const lead = await canvas.findByRole("radio", { name: /Launch lead/ });
    const team = canvas.getByRole("radio", { name: /Launch team/ });
    const submit = canvas.getByRole("button", { name: "Submit" });
    await expect(submit).toBeDisabled();
    lead.focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(team).toHaveFocus();
    await expect(team).not.toBeChecked();
    await userEvent.keyboard(" ");
    await expect(team).toBeChecked();
    await expect(submit).toBeEnabled();
  },
};
export const Approval: Story = { args: { scenario: "approval" } };
export const StructuredAnswer: Story = {
  args: { scenario: "structured" },
  play: async ({ canvas }) => {
    const json = await canvas.findByRole("group", { name: /JSON/ });
    await expect(json).toHaveAttribute("data-wrap", "true");
    await expect(json).toHaveTextContent(exampleDeploymentId);
    await expect(canvas.getByRole("table")).toHaveTextContent(
      "Stable identifier for this deployment.",
    );
  },
};
export const Activity: Story = {
  render: () => <ConversationActivityPreview />,
  play: async ({ canvas, userEvent }) => {
    const search = canvas.getByRole("button", { name: /Searched/ });
    search.focus();
    await userEvent.keyboard("{Enter}");
    await expect(search).toHaveAttribute("aria-expanded", "true");
    await expect(
      canvas.getByText(/QA found one open Safari regression/),
    ).toBeVisible();
    await userEvent.keyboard("{Enter}");
    await expect(search).toHaveAttribute("aria-expanded", "false");
  },
};
