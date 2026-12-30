// @vitest-environment happy-dom

import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light" }),
}));

vi.mock("@/hooks/use-emails", () => ({
  useSettings: () => ({ data: { imagePolicy: "show", trustedSenders: [] } }),
  useUpdateSettings: () => ({ mutate: vi.fn() }),
}));

import { ExpandedMessageCard } from "./EmailThread";

const preview = {
  id: "message-1",
  threadId: "thread-1",
  from: { name: "Sender", email: "sender@example.test" },
  to: [],
  subject: "Update",
  snippet: "Message text\nSent via sender.example.test",
  body: "",
  date: "2026-12-30T12:00:00.000Z",
  isRead: true,
  isStarred: false,
  isDraft: false,
  isSent: false,
  isArchived: false,
  isTrashed: false,
  labelIds: [],
};

describe("ExpandedMessageCard body preview", () => {
  afterEach(() => cleanup());

  it("waits for the full body before showing a signature in its final link form", async () => {
    const { container, rerender } = render(
      <ExpandedMessageCard email={preview} onCollapse={() => {}} />,
    );

    expect(container.textContent).not.toContain("Message text");
    expect(container.textContent).not.toContain("Sent via sender.example.test");

    rerender(
      <ExpandedMessageCard
        email={{
          ...preview,
          body: "Message text\nSent via Sender",
          bodyHtml:
            '<p>Message text</p><p>Sent via <a href="https://sender.example.test">Sender</a></p>',
        }}
        onCollapse={() => {}}
      />,
    );

    await waitFor(() => {
      const link = container.querySelector("iframe")?.contentDocument?.querySelector("a");
      expect(link?.textContent).toBe("Sender");
      expect(link?.href).toBe("https://sender.example.test/");
    });
  });
});
