// @vitest-environment happy-dom

import { ATTACHMENT_ONLY_MESSAGE } from "@agent-native/core/shared";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const send = vi.hoisted(() => vi.fn());

vi.mock("@agent-native/toolkit/app/chat/composer/index", () => ({
  PromptComposer: ({
    onSubmit,
    inlineTextAttachments,
  }: {
    onSubmit: (
      value: string,
      files: File[],
      references: [],
      options: object,
    ) => Promise<void> | void;
    inlineTextAttachments?: boolean;
  }) => (
    <button
      type="button"
      data-inline-text-attachments={String(inlineTextAttachments)}
      onClick={() =>
        void onSubmit(
          ATTACHMENT_ONLY_MESSAGE,
          [
            new File(["Create a usage dashboard"], "prompt.txt", {
              type: "text/plain",
            }),
          ],
          [],
          {},
        )
      }
    >
      submit
    </button>
  ),
}));

vi.mock("@agent-native/toolkit/app/chat", async () => ({
  ...(await import("../../../../../packages/toolkit/src/app/chat/prepare-prompt-composer-agent-handoff")),
  useSendToAgentChat: () => ({ send, isGenerating: false }),
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@tabler/icons-react", () => ({
  IconPlus: () => null,
  IconChartBar: () => null,
}));

vi.mock("@/components/ui/popover", () => ({
  Popover: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  PopoverContent: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  PopoverTrigger: () => null,
}));

import { NewDashboardDialog } from "./NewDashboardDialog";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  send.mockClear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

it("sends an attachment-only text prompt as a file", async () => {
  await act(async () => {
    root.render(<NewDashboardDialog />);
  });
  const submit = container.querySelector<HTMLButtonElement>(
    "[data-inline-text-attachments]",
  );
  await act(async () => {
    submit?.click();
    await vi.waitFor(() => expect(send).toHaveBeenCalledOnce());
  });

  expect(submit?.dataset.inlineTextAttachments).toBe("false");
  expect(send).toHaveBeenCalledWith(
    expect.objectContaining({
      message: ATTACHMENT_ONLY_MESSAGE,
      attachments: [
        {
          type: "file",
          name: "prompt.txt",
          contentType: "text/plain",
          data: "data:text/plain;base64,Q3JlYXRlIGEgdXNhZ2UgZGFzaGJvYXJk",
        },
      ],
      submit: true,
    }),
  );
});
