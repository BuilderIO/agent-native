// @vitest-environment happy-dom

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const uploadStatus = vi.hoisted(() => ({
  current: {
    isSuccess: true,
    isError: false,
    isFetching: false,
    data: { configured: false } as { configured: boolean } | undefined,
    refetch: vi.fn(),
  },
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@agent-native/core/client/uploads", () => ({
  useFileUploadStatus: () => uploadStatus.current,
}));

// Clips in pages is off: uploads go to Content's own file storage.
vi.mock("@agent-native/core/client/feature-flags", () => ({
  useFeatureFlag: () => false,
}));

vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: () => ({ data: undefined, isSuccess: false }),
  useActionMutation: () => ({ mutateAsync: vi.fn() }),
  callAction: vi.fn(),
  getBrowserTabId: () => "tab_1",
  setClientAppState: vi.fn(),
}));

vi.mock("@agent-native/toolkit/app/chat/FileStorageSetupPopover", async () => {
  const { createElement } = await import("react");
  return {
    FileStorageSetupPopover: ({
      open,
      status,
      onRetry,
    }: {
      open: boolean;
      status?: string;
      onRetry?: () => void;
    }) =>
      open
        ? createElement(
            "div",
            { "data-testid": "file-storage-setup-popover" },
            status === "unavailable"
              ? createElement(
                  "span",
                  {},
                  "onboarding.fileStorage.statusUnavailable",
                )
              : null,
            status === "unavailable"
              ? createElement(
                  "button",
                  { onClick: onRetry, "data-testid": "file-storage-retry" },
                  "common.retry",
                )
              : null,
          )
        : null,
  };
});

vi.mock("@tiptap/react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tiptap/react")>();
  const { createElement } = await import("react");
  return {
    ...actual,
    NodeViewWrapper: ({ children, ...props }: Record<string, unknown>) =>
      createElement("div", props, children as React.ReactNode),
  };
});

import { AudioBlock } from "./AudioBlock";
import { ImageBlock } from "./ImageBlock";
import { VideoBlock } from "./VideoBlock";

// The image block puts a pick's id on itself with a transaction of its own.
function fakeEditor() {
  const tr = { setNodeAttribute: vi.fn(), setMeta: vi.fn() };
  tr.setNodeAttribute.mockReturnValue(tr);
  tr.setMeta.mockReturnValue(tr);
  return {
    isEditable: true,
    isDestroyed: false,
    on() {},
    off() {},
    state: { tr },
    view: { dispatch: vi.fn() },
  };
}

function mediaNodeProps(
  type: "image" | "video" | "audio",
  options: Record<string, unknown> = {},
  editor = fakeEditor(),
) {
  return {
    node: {
      attrs: { src: null, alt: "", uploadId: null },
      type: { name: type },
    },
    editor,
    deleteNode: vi.fn(),
    selected: true,
    updateAttributes: vi.fn(),
    extension: { options },
    getPos: () => 1,
  } as never;
}

describe("rich editor media upload storage gates", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    uploadStatus.current = {
      isSuccess: true,
      isError: false,
      isFetching: false,
      data: { configured: false },
      refetch: vi.fn(),
    };
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    document.body.replaceChildren();
    vi.unstubAllGlobals();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", false);
  });

  it.each([
    ["image", ImageBlock],
    ["video", VideoBlock],
    ["audio", AudioBlock],
  ] as const)(
    "keeps %s storage setup hidden until upload is requested",
    (type, Block) => {
      act(() => root.render(createElement(Block, mediaNodeProps(type))));

      expect(
        container.querySelector('[data-testid="file-storage-setup-popover"]'),
      ).toBeNull();
      const uploadButton = Array.from(
        container.querySelectorAll("button"),
      ).find((button) => button.textContent === "editor.media.uploadFile");
      expect(uploadButton).not.toBeNull();
      act(() => uploadButton?.click());
      expect(
        container.querySelector('[data-testid="file-storage-setup-popover"]'),
      ).not.toBeNull();
    },
  );

  it("sends a private image upload to the picker without file storage", () => {
    const onImageFilePickerRequest = vi.fn();
    const editor = fakeEditor();
    act(() =>
      root.render(
        createElement(
          ImageBlock,
          mediaNodeProps(
            "image",
            {
              usesPrivateImageUploads: () => true,
              onImageFilePickerRequest,
            },
            editor,
          ),
        ),
      ),
    );

    const uploadButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "editor.media.uploadFile",
    );
    act(() => uploadButton?.click());

    expect(onImageFilePickerRequest).toHaveBeenCalledOnce();
    // The pick's id goes on the block outside undo history.
    expect(editor.state.tr.setNodeAttribute).toHaveBeenCalledWith(
      1,
      "uploadId",
      expect.stringMatching(/^image-picker-/),
    );
    expect(editor.state.tr.setMeta).toHaveBeenCalledWith("addToHistory", false);
    expect(editor.view.dispatch).toHaveBeenCalledWith(editor.state.tr);
    expect(
      container.querySelector('[data-testid="file-storage-setup-popover"]'),
    ).toBeNull();
  });

  it.each([
    ["image", "loading", ImageBlock, false],
    ["image", "error", ImageBlock, true],
    ["video", "loading", VideoBlock, false],
    ["video", "error", VideoBlock, true],
    ["audio", "loading", AudioBlock, false],
    ["audio", "error", AudioBlock, true],
  ] as const)(
    "shows retry instead of setup when %s storage status is %s",
    async (type, _state, Block, isError) => {
      const refetch = vi.fn();
      uploadStatus.current = {
        isSuccess: false,
        isError,
        isFetching: !isError,
        data: undefined,
        refetch,
      };

      act(() => root.render(createElement(Block, mediaNodeProps(type))));

      expect(
        container.querySelector('[data-testid="file-storage-setup-popover"]'),
      ).toBeNull();
      const fileInput =
        container.querySelector<HTMLInputElement>('input[type="file"]');
      expect(fileInput === null || fileInput.disabled).toBe(true);
      expect(document.body.textContent).not.toContain(
        "onboarding.fileStorage.statusUnavailable",
      );
      const uploadButton = Array.from(
        container.querySelectorAll("button"),
      ).find((button) => button.textContent === "editor.media.uploadFile");
      act(() => uploadButton?.click());
      expect(document.body.textContent).toContain(
        "onboarding.fileStorage.statusUnavailable",
      );

      await act(async () => {
        document.body
          .querySelector<HTMLButtonElement>(
            '[data-testid="file-storage-retry"]',
          )
          ?.click();
      });

      expect(refetch).toHaveBeenCalledOnce();
    },
  );

  it.each([
    ["video", VideoBlock],
    ["audio", AudioBlock],
  ] as const)(
    "opens no %s file picker when the editor refuses uploads",
    (type, Block) => {
      uploadStatus.current = {
        isSuccess: true,
        isError: false,
        isFetching: false,
        data: { configured: true },
        refetch: vi.fn(),
      };
      const pickerClick = vi
        .spyOn(HTMLInputElement.prototype, "click")
        .mockImplementation(() => {});
      const refuseUpload = vi.fn(() => true);

      act(() => root.render(createElement(Block, mediaNodeProps(type))));
      const uploadButton = () =>
        Array.from(container.querySelectorAll("button")).find(
          (button) => button.textContent === "editor.media.uploadFile",
        );
      act(() => uploadButton()?.click());
      expect(pickerClick).toHaveBeenCalledOnce();

      pickerClick.mockClear();
      act(() =>
        root.render(
          createElement(Block, mediaNodeProps(type, { refuseUpload })),
        ),
      );
      act(() => uploadButton()?.click());

      expect(refuseUpload).toHaveBeenCalledOnce();
      expect(pickerClick).not.toHaveBeenCalled();
      pickerClick.mockRestore();
    },
  );
});
