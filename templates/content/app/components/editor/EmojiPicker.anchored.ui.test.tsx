// @vitest-environment happy-dom

import { describe, expect, it, vi } from "vitest";

import { queryByLabel, renderUi } from "@/test-utils/render-ui";

import { EmojiPicker } from "./EmojiPicker";

vi.mock("@agent-native/core/client/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/i18n")>()),
  useT: () => (key: string) => key,
  useIconPickerLabels: () => ({}),
}));

vi.mock("@agent-native/toolkit/icons", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/toolkit/icons")>()),
  ResourceIconPicker: ({ open }: { open?: boolean }) => (
    <div aria-label={open ? "picker open" : "picker closed"} />
  ),
}));

function ColumnIcon({ open }: { open: boolean }) {
  return (
    <EmojiPicker
      icon={null}
      onSelect={() => {}}
      open={open}
      onOpenChange={() => {}}
      anchored
      anchorElement={document.body}
    />
  );
}

describe("anchored icon picker", () => {
  it("mounts the picker the first time it opens, and keeps it mounted after", () => {
    const view = renderUi(<ColumnIcon open={false} />);
    expect(queryByLabel("picker closed")).toBeNull();
    expect(queryByLabel("picker open")).toBeNull();

    view.rerender(<ColumnIcon open />);
    expect(queryByLabel("picker open")).not.toBeNull();

    view.rerender(<ColumnIcon open={false} />);
    expect(queryByLabel("picker closed")).not.toBeNull();

    view.rerender(<ColumnIcon open />);
    expect(queryByLabel("picker open")).not.toBeNull();
  });
});
