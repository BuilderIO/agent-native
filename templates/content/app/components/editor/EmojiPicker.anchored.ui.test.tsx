// @vitest-environment happy-dom

import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import {
  byLabel,
  click,
  nextFrame,
  press,
  queryByLabel,
  renderUi,
} from "@/test-utils/render-ui";

import { EmojiPicker } from "./EmojiPicker";

vi.mock("@agent-native/core/client/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/i18n")>()),
  useT: () => (key: string) => key,
  useIconPickerLabels: () => ({}),
}));

function ColumnIcon() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label="Change icon"
        onClick={() => setOpen(true)}
      >
        Change icon
      </button>
      <EmojiPicker
        icon={null}
        onSelect={() => {}}
        open={open}
        onOpenChange={setOpen}
        anchored
        anchorElement={document.body}
      />
    </>
  );
}

function iconSearch() {
  return queryByLabel("editor.emojiFilter");
}

describe("anchored icon picker", () => {
  it("opens each time it is asked for, and closes with Escape", async () => {
    renderUi(<ColumnIcon />);
    expect(iconSearch()).toBeNull();

    for (const attempt of ["first", "second"]) {
      await click(byLabel("Change icon"));
      await nextFrame();
      expect(iconSearch(), `${attempt} open`).not.toBeNull();

      await press(byLabel("editor.emojiFilter"), "Escape");
      await nextFrame();
      expect(iconSearch(), `${attempt} close`).toBeNull();
    }
  });
});
