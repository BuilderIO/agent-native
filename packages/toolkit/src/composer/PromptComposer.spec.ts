// @vitest-environment happy-dom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  buildPromptComposerSubmission,
  createChatAttachmentAdapter,
  PromptComposer,
  resolveComposerModelStatusChecksEnabled,
  shouldGateComposerForEngine,
  shouldCheckModelStatus,
  type PromptComposerFile,
} from "./PromptComposer.js";

const ATTACHMENT_ONLY_MESSAGE = "Use the attached context.";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("shouldGateComposerForEngine", () => {
  it("blocks the composer only after a provider is confirmed missing", () => {
    expect(shouldGateComposerForEngine("unknown")).toBe(false);
    expect(shouldGateComposerForEngine("unavailable")).toBe(false);
    expect(shouldGateComposerForEngine("missing")).toBe(true);
  });

  it("leaves the composer usable once an engine is configured", () => {
    expect(shouldGateComposerForEngine("configured")).toBe(false);
  });
});

describe("shouldCheckModelStatus", () => {
  it("checks hosted engines and skips local runtimes", () => {
    expect(shouldCheckModelStatus({ selectedEngine: "openai" })).toBe(true);
    expect(shouldCheckModelStatus({ selectedEngine: "codex-cli" })).toBe(false);
    expect(
      shouldCheckModelStatus({ enabled: true, selectedEngine: "codex-cli" }),
    ).toBe(true);
    expect(
      shouldCheckModelStatus({ enabled: false, selectedEngine: "openai" }),
    ).toBe(false);
  });
});

describe("resolveComposerModelStatusChecksEnabled", () => {
  it("uses the persisted engine when no picker selection is provided", () => {
    expect(
      resolveComposerModelStatusChecksEnabled({ defaultEngine: "codex-cli" }),
    ).toBe(false);
    expect(
      resolveComposerModelStatusChecksEnabled({ defaultEngine: "openai" }),
    ).toBe(true);
  });

  it("prefers an explicit engine and honors an explicit host override", () => {
    expect(
      resolveComposerModelStatusChecksEnabled({
        selectedEngine: "codex-cli",
        defaultEngine: "openai",
      }),
    ).toBe(false);
    expect(
      resolveComposerModelStatusChecksEnabled({
        enabled: false,
        selectedEngine: "openai",
      }),
    ).toBe(false);
  });
});

describe("buildPromptComposerSubmission", () => {
  it("lets hosts extract uploaded text without reading or duplicating it in the prompt", async () => {
    const file = new File(["source"], "component.tsx", { type: "text/plain" });
    const read = vi.spyOn(file, "text");
    const result = await buildPromptComposerSubmission({
      text: "Review",
      inlineTextAttachments: false,
      attachments: [{ file, name: file.name, id: "source", type: "document" }],
    });
    expect(result).toEqual({ text: "Review", files: [file] });
    expect(result.files[0]).toBe(file);
    expect(read).not.toHaveBeenCalled();
  });
  describe("synthetic pasted text", () => {
    function pastedFile() {
      return new File(["Pasted notes"], "pasted-text-example.txt", {
        type: "text/plain",
      });
    }
    function attachmentOf(file: File) {
      return [{ file, name: file.name, id: "paste", type: "document" }];
    }

    it("uses the shared attachment-only message when a host extracts uploads", async () => {
      const file = pastedFile();
      const read = vi.spyOn(file, "text");
      const result = await buildPromptComposerSubmission({
        text: "",
        inlineTextAttachments: false,
        attachments: attachmentOf(file),
      });
      expect(result).toEqual({ text: ATTACHMENT_ONLY_MESSAGE, files: [file] });
      expect(result.files[0]).toBe(file);
      expect(read).not.toHaveBeenCalled();
    });

    it("leaves typed text as the whole request when the host extracts uploads", async () => {
      const file = pastedFile();
      const result = await buildPromptComposerSubmission({
        text: "Review",
        inlineTextAttachments: false,
        attachments: attachmentOf(file),
      });
      expect(result).toEqual({ text: "Review", files: [file] });
      expect(result.text).not.toContain("Pasted notes");
    });

    it("keeps default-inline pasted text as the request", async () => {
      const result = await buildPromptComposerSubmission({
        text: "",
        attachments: attachmentOf(pastedFile()),
      });
      expect(result.text).toBe("Pasted notes");
      expect(result.text).not.toContain(ATTACHMENT_ONLY_MESSAGE);
      expect(result.text).not.toContain("<uploaded-text-file");
      expect(result.files).toEqual([]);
    });

    it("keeps typed text and inlines pasted content for hosts that submit one string", async () => {
      const result = await buildPromptComposerSubmission({
        text: "Review",
        attachments: attachmentOf(pastedFile()),
      });
      expect(result).toEqual({ text: "Review\n\nPasted notes", files: [] });
    });
  });
  it("keeps default-inline uploaded text free of the attachment-only sentinel", async () => {
    const file = new File(["Build a pricing page"], "brief.txt", {
      type: "text/plain",
    });
    const result = await buildPromptComposerSubmission({
      text: "",
      attachments: [{ file, name: file.name, id: "brief", type: "document" }],
    });

    expect(result.text).not.toContain(ATTACHMENT_ONLY_MESSAGE);
    expect(result.text).toContain("Build a pricing page");
  });

  it("uses the attachment-only sentinel for non-inlineable uploaded files", async () => {
    const file = new File(["%PDF-1.7"], "brief.pdf", {
      type: "application/pdf",
    });
    const result = await buildPromptComposerSubmission({
      text: "",
      inlineTextAttachments: false,
      attachments: [{ file, name: file.name, id: "brief", type: "document" }],
    });

    expect(result).toEqual({ text: ATTACHMENT_ONLY_MESSAGE, files: [file] });
  });

  it("uses the attachment-only sentinel for extracted uploaded text", async () => {
    const file = new File(["Build a pricing page"], "prompt.txt", {
      type: "text/plain",
    });
    const result = await buildPromptComposerSubmission({
      text: "",
      inlineTextAttachments: false,
      attachments: [{ file, name: file.name, id: "prompt", type: "document" }],
    });

    expect(result).toEqual({ text: ATTACHMENT_ONLY_MESSAGE, files: [file] });
  });

  it("keeps inline uploaded text without an attachment-only sentinel", async () => {
    const file = new File(["Build a pricing page"], "prompt.txt", {
      type: "text/plain",
    });
    const result = await buildPromptComposerSubmission({
      text: "",
      attachments: [{ file, name: file.name, id: "prompt", type: "document" }],
    });

    expect(result.text).not.toContain(ATTACHMENT_ONLY_MESSAGE);
    expect(result.text).toContain("<uploaded-text-file");
    expect(result.text).toContain("Build a pricing page");
    expect(result.files).toEqual([file]);
  });

  it("passes images through files only — never inlines base64 into prompt text", async () => {
    const file = new File(["fake image"], "sketch.png", {
      type: "image/png",
    });

    const result = await buildPromptComposerSubmission({
      text: "",
      attachments: [
        {
          id: "sketch.png",
          name: "sketch.png",
          type: "image",
          file,
        },
      ],
    });

    expect(result.files).toEqual([file]);
    expect(result.text).not.toContain("data:image");
    expect(result.text).not.toContain("<uploaded-image");
  });

  it("escapes inline attachment metadata in standalone submissions", async () => {
    const file = new File(["hello"], 'bad"name&.md', {
      type: "text/markdown",
    });

    const result = await buildPromptComposerSubmission({
      text: "Review this",
      attachments: [
        {
          id: "bad",
          name: file.name,
          type: "document",
          file,
        },
      ],
    });

    expect(result.text).toContain('name="bad&quot;name&amp;.md"');
    expect(result.text).not.toContain('name="bad"name&.md"');
  });

  it("does not include image data in prompt text regardless of file size", async () => {
    const smallFile = new File(["small image"], "small.png", {
      type: "image/png",
    });
    const largeFile = new File([new Uint8Array(3 * 1024 * 1024)], "large.png", {
      type: "image/png",
    });

    for (const file of [smallFile, largeFile]) {
      const result = await buildPromptComposerSubmission({
        text: "",
        attachments: [{ id: file.name, name: file.name, type: "image", file }],
      });
      expect(result.files).toEqual([file]);
      expect(result.text).not.toContain("data:image");
    }
  });
});

describe("PromptComposer scoped runtime", () => {
  it("does not loop when the selection observer updates state with an inline callback", async () => {
    let calls = 0;
    function ObserverHarness() {
      const [, setSelection] = React.useState<unknown>();
      return React.createElement(PromptComposer, {
        includeDefaultSlashSkills: false,
        onModelSelectionChange: (selection) => {
          calls += 1;
          setSelection(selection);
        },
        onSubmit: () => {},
        showModelSelector: false,
        voiceEnabled: false,
      });
    }

    await act(async () => {
      root.render(React.createElement(ObserverHarness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(calls).toBe(1);
  });

  it("does not carry attachments across draft scopes", async () => {
    let attachedFiles: PromptComposerFile[] = [];
    const renderComposer = (draftScope: string) =>
      root.render(
        React.createElement(PromptComposer, {
          attachmentsEnabled: true,
          draftScope,
          includeDefaultSlashSkills: false,
          onAttachmentsChange: (files) => {
            attachedFiles = files;
          },
          onSubmit: () => {},
          plusMenuMode: "upload-only",
          showModelSelector: false,
          voiceEnabled: false,
        }),
      );

    await act(async () => {
      renderComposer("prompt-scope-a");
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    const input =
      container.querySelector<HTMLInputElement>('input[type="file"]');
    expect(input).not.toBeNull();
    const file = new File(["pending"], "pending.txt", { type: "text/plain" });
    Object.defineProperty(input, "files", {
      configurable: true,
      value: [file],
    });

    await act(async () => {
      input?.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(attachedFiles).toHaveLength(1);

    await act(async () => {
      renderComposer("prompt-scope-b");
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(attachedFiles).toHaveLength(0);
  });
});

describe("PromptComposer attachment policy", () => {
  it("keeps SVGs out of standalone prompts while chat stages them as documents", async () => {
    await act(async () => {
      root.render(
        React.createElement(PromptComposer, {
          attachmentsEnabled: true,
          includeDefaultSlashSkills: false,
          onSubmit: () => {},
          plusMenuMode: "upload-only",
          showModelSelector: false,
          voiceEnabled: false,
        }),
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    const standaloneAccept = container
      .querySelector<HTMLInputElement>('input[type="file"]')
      ?.getAttribute("accept")
      ?.split(",");
    expect(standaloneAccept).toContain(".pdf");
    expect(standaloneAccept).not.toContain(".svg");

    const chatAdapter = createChatAttachmentAdapter();
    expect(chatAdapter.accept.split(",")).toEqual(
      expect.arrayContaining(["image/svg+xml", ".svg", ".png", ".pdf"]),
    );
    await expect(
      chatAdapter.add({
        file: new File(["<svg/>"], "logo.svg", { type: "image/svg+xml" }),
      }),
    ).resolves.toMatchObject({
      type: "document",
      name: "logo.svg",
      contentType: "image/svg+xml",
    });
    await expect(
      chatAdapter.add({
        file: new File(["png"], "logo.png", { type: "image/png" }),
      }),
    ).resolves.toMatchObject({ type: "image", name: "logo.png" });
  });

  it("shows why a file was rejected when the host passes no error handler", async () => {
    await act(async () => {
      root.render(
        React.createElement(PromptComposer, {
          attachmentsEnabled: true,
          includeDefaultSlashSkills: false,
          onSubmit: () => {},
          plusMenuMode: "upload-only",
          showModelSelector: false,
          voiceEnabled: false,
        }),
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    const editor = container.querySelector<HTMLElement>(
      ".agent-composer-prosemirror",
    );
    expect(editor).not.toBeNull();
    const pasteEvent = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(pasteEvent, "clipboardData", {
      value: {
        files: [new File(["<svg/>"], "logo.svg", { type: "image/svg+xml" })],
        getData: () => "",
      },
    });

    await act(async () => {
      editor?.dispatchEvent(pasteEvent);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });

    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      "Could not attach the pasted image. Try a different format.",
    );
  });
});
