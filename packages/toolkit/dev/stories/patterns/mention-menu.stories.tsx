import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { MentionPopover } from "../../../src/composer/MentionPopover.js";
import type { MentionItem } from "../../../src/composer/types.js";
import guide from "./mention-menu.docs.md?raw";

import "../../../src/styles.css";

// The rows Content's comment box shows: people with their email under the
// name, and agents with what they run on.
const items: MentionItem[] = [
  {
    id: "member:alice",
    label: "Alice Moore",
    description: "alice@example.com",
    media: { type: "text", text: "AM", backgroundColor: "#7c3aed" },
    source: "host",
    refType: "member",
    section: "People",
  },
  {
    id: "member:sam",
    label: "Sam Rivera",
    description: "sam.rivera@example.com",
    media: { type: "text", text: "SR", backgroundColor: "#0891b2" },
    source: "host",
    refType: "member",
    section: "People",
  },
  {
    id: "agent:claude-code",
    label: "Claude Code",
    description: "Runs on your computer",
    icon: "agent",
    source: "host",
    refType: "agent",
    section: "Your agents",
  },
  {
    id: "agent:no-description",
    label: "Review bot",
    icon: "agent",
    source: "host",
    refType: "agent",
    section: "Your agents",
  },
];

function MentionMenu({ density }: { density: "default" | "stacked" }) {
  return (
    <div className="h-[36rem]">
      <MentionPopover
        type="@"
        position={{ top: 520, bottom: 560, left: 24, width: 320 }}
        mentionItems={items}
        skills={[]}
        isLoading={false}
        query=""
        density={density}
        keepSectionOrder
        showKeyHints
        onSelectMention={() => undefined}
        onSelectSkill={() => undefined}
        onClose={() => undefined}
      />
    </div>
  );
}

const meta = {
  title: "Patterns/Mention menu",
  component: MentionMenu,
  parameters: {
    layout: "fullscreen",
    docs: { description: { component: guide } },
  },
  args: { density: "stacked" },
} satisfies Meta<typeof MentionMenu>;

export default meta;

type Story = StoryObj<typeof meta>;

async function menuRows(canvasElement: HTMLElement) {
  const body = canvasElement.ownerDocument.body;
  return waitFor(() => {
    const rows = Array.from(
      body.querySelectorAll<HTMLElement>(
        '[data-agent-native-mention-popover="true"] [role="option"]',
      ),
    );
    if (rows.length !== items.length) throw new Error("the menu is not open");
    return rows;
  });
}

/**
 * Content's comment box: a name over a description in each row. Every row
 * grows to hold both lines, so none is cut off or runs into the next.
 */
export const Stacked: Story = {
  play: async ({ canvasElement }) => {
    const rows = await menuRows(canvasElement);
    const minHeight = parseFloat(
      getComputedStyle(rows[0]).getPropertyValue("--control-height-4"),
    );
    for (const [index, row] of rows.entries()) {
      const box = row.getBoundingClientRect();
      await expect(box.height).toBeGreaterThanOrEqual(minHeight);
      await expect(row.scrollHeight).toBeLessThanOrEqual(row.clientHeight);
      for (const part of row.querySelectorAll<HTMLElement>("span")) {
        const text = part.getBoundingClientRect();
        await expect(text.top).toBeGreaterThanOrEqual(box.top);
        await expect(text.bottom).toBeLessThanOrEqual(box.bottom);
      }
      const next = rows[index + 1];
      if (next && next.parentElement === row.parentElement) {
        await expect(box.bottom).toBeLessThanOrEqual(
          next.getBoundingClientRect().top,
        );
      }
    }
    const withDescription = rows[0].getBoundingClientRect().height;
    await expect(withDescription).toBeGreaterThan(minHeight);
  },
};

/** The one-line menu every chat composer uses keeps the control height. */
export const OneLine: Story = {
  args: { density: "default" },
  play: async ({ canvasElement }) => {
    const rows = await menuRows(canvasElement);
    const height = parseFloat(
      getComputedStyle(rows[0]).getPropertyValue("--control-height-4"),
    );
    for (const row of rows) {
      await expect(row.getBoundingClientRect().height).toBe(height);
    }
  },
};
