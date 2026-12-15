// @vitest-environment happy-dom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PromptComposer, type PromptComposerProps } from "./PromptComposer.js";
import type { TiptapComposerHandle } from "./TiptapComposer.js";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  localStorage.clear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

async function render(props: Partial<PromptComposerProps> = {}) {
  await act(async () => {
    root.render(
      <PromptComposer
        composerRef={React.createRef<TiptapComposerHandle>()}
        onSubmit={vi.fn()}
        draftScope="header-slot-test"
        showModelSelector={false}
        modelStatusChecksEnabled={false}
        includeDefaultMentionSearch={false}
        includeDefaultSlashSkills={false}
        voiceEnabled={false}
        {...props}
      />,
    );
  });
}

describe("composer header slot", () => {
  it("renders the host's row inside the message box, above the input", async () => {
    await render({
      headerSlot: <div data-testid="host-header">3 changes</div>,
    });
    const row = container.querySelector(
      '[data-agent-composer-slot="header-row"]',
    );
    const editor = container.querySelector(".ProseMirror");
    if (!row || !editor) throw new Error("the header row or input is missing");
    expect(row.querySelector('[data-testid="host-header"]')).not.toBeNull();
    expect(row.closest('[data-agent-composer-slot="root"]')).not.toBeNull();
    expect(
      row.compareDocumentPosition(editor) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("adds no row when the host passes nothing", async () => {
    await render();
    expect(
      container.querySelector('[data-agent-composer-slot="header-row"]'),
    ).toBeNull();
    await render({ headerSlot: null });
    expect(
      container.querySelector('[data-agent-composer-slot="header-row"]'),
    ).toBeNull();
  });
});
