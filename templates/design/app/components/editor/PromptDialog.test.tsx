// @vitest-environment happy-dom

import type { PromptComposerProps } from "@agent-native/toolkit/app/chat/composer/index";
import {
  act,
  cloneElement,
  createRef,
  lazy,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactElement,
} from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ATTACHMENT_ONLY_MESSAGE } from "../../lib/attachment-only-generation";
import { MAX_UPLOAD_BYTES } from "../../lib/upload-limits";
import PromptPopover from "./PromptDialog";

interface ComposerStubProps {
  toolbarSlot?: React.ReactNode;
  disabled?: boolean;
  submissionDisabled?: boolean;
  attachButton?: unknown;
  contextMenuItems?: PromptComposerProps["contextMenuItems"];
  attachmentAdapter?: PromptComposerProps["attachmentAdapter"];
  inlineTextAttachments?: boolean;
  maxDocumentAttachmentBytes?: number;
  contextItems?: unknown[];
  onRemoveContextItem?: (key: string) => void;
  draftScope?: string;
  initialText?: string;
  initialTextKey?: string | number;
  requireAgentEngine?: boolean;
  composerRef?: React.Ref<{ focus: () => void }>;
  layoutVariant?: string;
  voiceEnabled?: boolean;
  onTextChange?: (text: string) => void;
  onAttachmentsChange?: (files: File[]) => void;
  onSubmit: (
    text: string,
    files: File[],
    references: unknown[],
    options: Record<string, unknown>,
  ) => void | Promise<void>;
  onBeforeSubmit?: () => boolean | Promise<boolean>;
  submitting?: boolean;
}
const mockComposer = vi.hoisted(() => ({
  current: null as ComposerStubProps | null,
}));

vi.mock("@agent-native/core/client/api-path", () => ({
  agentNativePath: (path: string) => path,
  appApiPath: (path: string) => path,
  appBasePath: () => "",
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT:
    () =>
    (key: string, options?: Record<string, unknown>): string =>
      options ? `${key}:${JSON.stringify(options)}` : key,
}));

const mockActiveOrg = vi.hoisted(() => ({
  current: { orgId: "org-a" } as { orgId: string | null } | undefined,
}));
const mockOrgPending = vi.hoisted(() => ({ current: false }));
const mockOrgQueryOptions = vi.hoisted(() => ({
  values: [] as Array<{ enabled?: boolean } | undefined>,
}));
const mockEagerUpload = vi.hoisted(() => ({
  implementation: async (files: File[]) =>
    files.map((file) => ({ path: `/uploads/${file.name}`, size: file.size })),
  useUploadCallback: false,
}));
const mockPreparePromptImageAttachment = vi.hoisted(() => vi.fn());

vi.mock("@agent-native/core/client/org", () => ({
  useOrg: (options?: { enabled?: boolean }) => {
    mockOrgQueryOptions.values.push(options);
    return {
      data: mockActiveOrg.current,
      isPending: mockOrgPending.current,
    };
  },
}));

vi.mock("@agent-native/toolkit/composer", () => ({
  PromptComposer: (props: ComposerStubProps) => {
    mockComposer.current = props;
    const [text, setText] = useState("");
    const [files, setFiles] = useState<File[]>([]);
    const editorRef = useRef<HTMLTextAreaElement>(null);
    const appliedSeedKey = useRef<string | number | undefined>(undefined);
    useImperativeHandle(props.composerRef, () => ({
      focus: () => editorRef.current?.focus(),
    }));
    useEffect(() => {
      const key = props.initialTextKey ?? props.initialText;
      if (props.initialText !== undefined && appliedSeedKey.current !== key) {
        appliedSeedKey.current = key;
        setText(props.initialText);
      }
    }, [props.initialText, props.initialTextKey]);
    return (
      <div
        data-testid="prompt-composer"
        data-draft-scope={props.draftScope ?? ""}
        data-initial-text={props.initialText ?? ""}
        data-initial-text-key={String(props.initialTextKey ?? "")}
        data-disabled={String(Boolean(props.disabled))}
        data-layout-variant={props.layoutVariant}
      >
        {props.toolbarSlot}
        <textarea
          ref={editorRef}
          data-testid="prompt-editor"
          disabled={props.disabled}
          value={text}
          onInput={(event) => {
            setText(event.currentTarget.value);
            props.onTextChange?.(event.currentTarget.value);
          }}
        />
        <input
          data-testid="prompt-file-input"
          type="file"
          disabled={props.disabled}
          onChange={(event) => {
            const nextFiles = Array.from(event.currentTarget.files ?? []);
            setFiles(nextFiles);
            props.onAttachmentsChange?.(nextFiles);
          }}
        />
        {files.map((file) => (
          <button
            key={file.name}
            data-testid="remove-file"
            onClick={() => {
              const remaining = files.filter((item) => item !== file);
              setFiles(remaining);
              props.onAttachmentsChange?.(remaining);
            }}
          >
            {file.name}
          </button>
        ))}
        <button
          type="button"
          data-testid="composer-submit"
          disabled={
            props.disabled || props.submitting || props.submissionDisabled
          }
          onClick={() =>
            Promise.resolve(
              props.onSubmit(text || "  hello world  \n", files, [], {}),
            ).catch(() => {})
          }
        >
          submit
        </button>
      </div>
    );
  },
}));

vi.mock("@agent-native/toolkit/composer/use-eager-file-uploads", () => ({
  useEagerFileUploads: (
    upload: (files: File[]) => Promise<readonly unknown[]>,
  ) => {
    const [uploading, setUploading] = useState(false);
    const uploadFiles = useCallback(
      async (files: File[]) => {
        if (files.length === 0) return [];
        setUploading(true);
        try {
          return await (mockEagerUpload.useUploadCallback
            ? upload(files)
            : mockEagerUpload.implementation(files));
        } finally {
          setUploading(false);
        }
      },
      [upload],
    );
    return {
      commitFiles: () => {},
      discardFiles: () => {},
      retainFiles: () => {},
      syncFiles: () => {},
      uploadFiles,
      uploading,
      reset: () => {},
    };
  },
}));

vi.mock("@/lib/prompt-image-optimization", () => ({
  preparePromptImageAttachment: (...args: unknown[]) =>
    mockPreparePromptImageAttachment(...args),
}));

vi.mock("@agent-native/core/embedding/react", () => ({
  EmbeddedApp: () => null,
}));

vi.mock("@agent-native/toolkit/ui/base-ui/popover", () => ({
  Popover: ({ children }: { children: unknown }) => (
    <div>{children as never}</div>
  ),
  PopoverPopup: ({ children }: { children: unknown }) => (
    <div>{children as never}</div>
  ),
  PopoverTrigger: ({
    render,
    children,
  }: {
    render: ReactElement;
    children: unknown;
  }) => cloneElement(render, undefined, children as never),
}));

vi.mock("@/components/templates/TemplatePreview", () => ({
  TemplatePreview: ({ title }: { title: string }) => (
    <span data-template-preview={title} />
  ),
}));

const toastError = vi.fn();
vi.mock("@agent-native/toolkit/ui/base-ui/toast", async () => {
  const { sonnerShapedToast } =
    await import("@/test-support/sonner-shaped-toast");
  const recorded = (() => ({
    toast: { error: (...args: unknown[]) => toastError(...args) },
  }))();
  return { toast: sonnerShapedToast(recorded.toast) };
});

let cleanup: (() => Promise<void>) | undefined;
let root: Root | undefined;
let container: HTMLDivElement | undefined;

beforeEach(() => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  mockActiveOrg.current = { orgId: "org-a" };
  mockOrgPending.current = false;
  mockOrgQueryOptions.values = [];
  mockEagerUpload.implementation = async (files) =>
    files.map((file) => ({ path: `/uploads/${file.name}`, size: file.size }));
  mockEagerUpload.useUploadCallback = false;
  mockPreparePromptImageAttachment.mockReset();
});

afterEach(async () => {
  await cleanup?.();
  cleanup = undefined;
  root = undefined;
  container = undefined;
  document.body.replaceChildren();
  vi.restoreAllMocks();
  toastError.mockClear();
});

async function renderPopover(props: Record<string, unknown>) {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  cleanup = async () => {
    await act(async () => root?.unmount());
    container?.remove();
  };
  await act(async () => {
    root!.render(
      <PromptPopover
        open
        onOpenChange={() => {}}
        title="Generate design"
        onSubmit={() => {}}
        {...props}
      />,
    );
  });
}

describe("PromptPopover lazy editor composer", () => {
  it("forwards the shared AI readiness gate to its composer", async () => {
    await renderPopover({ requireAgentEngine: true });

    expect(mockComposer.current?.requireAgentEngine).toBe(true);
  });

  it("keeps the composer area visible while the lazy chunk loads", async () => {
    let resolveComposer!: (module: {
      default: React.ComponentType<PromptComposerProps>;
    }) => void;
    const LoadedComposer: React.ComponentType<PromptComposerProps> = () => (
      <div data-testid="loaded-prompt-composer" />
    );
    const DelayedComposer = lazy(
      () =>
        new Promise<{ default: React.ComponentType<PromptComposerProps> }>(
          (resolve) => {
            resolveComposer = resolve;
          },
        ),
    );

    await renderPopover({ composerComponent: DelayedComposer });

    const fallback = container!.querySelector('[aria-busy="true"]');
    expect(fallback?.querySelector(".h-16.w-full")).toBeTruthy();
    expect(fallback?.querySelector(".size-8")).toBeTruthy();

    await act(async () => {
      resolveComposer({ default: LoadedComposer });
      await Promise.resolve();
    });

    expect(
      container!.querySelector('[data-testid="loaded-prompt-composer"]'),
    ).toBeTruthy();
  });
});

describe("PromptPopover inline home", () => {
  it("toggles Diverge in one click without changing the brief", async () => {
    const onSubmit = vi.fn();
    await renderPopover({
      inline: true,
      showDesignControls: true,
      initialText: "Make a chart",
      onSubmit,
    });
    const experiment = container?.querySelector<HTMLButtonElement>(
      'button[aria-label="promptDialog.experiment"]',
    );
    if (!experiment) throw new Error("Missing Diverge toggle");
    expect(
      container?.querySelector(
        'button[aria-label^="promptDialog.selectedStyle"]',
      ),
    ).toBeNull();
    expect(experiment.getAttribute("aria-pressed")).toBe("false");
    const toggle = () =>
      act(async () => {
        experiment.dispatchEvent(
          new MouseEvent("click", { bubbles: true, detail: 1 }),
        );
      });
    await toggle();
    expect(experiment.getAttribute("aria-pressed")).toBe("true");
    await toggle();
    expect(experiment.getAttribute("aria-pressed")).toBe("false");
    await toggle();
    expect(experiment.getAttribute("aria-pressed")).toBe("true");
    expect(onSubmit).not.toHaveBeenCalled();
    const submit = container?.querySelector<HTMLButtonElement>(
      '[data-testid="composer-submit"]',
    );
    if (!submit) throw new Error("Missing composer submit button");
    await act(async () => submit.click());
    expect(onSubmit).toHaveBeenCalledWith("Make a chart", [], {
      designOptions: { experiment: true },
    });
  });

  it("renders the large home composer with dictation", async () => {
    await renderPopover({ inline: true });
    expect(mockComposer.current?.layoutVariant).toBe("hero");
    expect(mockComposer.current?.voiceEnabled).toBe(true);
    expect(
      container
        ?.querySelector("[data-design-inline-prompt]")
        ?.getAttribute("data-agentkit-composer-size"),
    ).toBe("large");
  });

  it("keeps the composer calm while its submit preflight runs", async () => {
    let resolvePreflight!: (result: boolean) => void;
    const preflight = new Promise<boolean>((resolve) => {
      resolvePreflight = resolve;
    });
    const onBeforeSubmit = vi.fn(() => preflight);
    const onSubmit = vi.fn();
    await renderPopover({ inline: true, onBeforeSubmit, onSubmit });

    expect(container?.querySelector('[aria-busy="true"]')).toBeNull();
    expect(mockComposer.current).toBeDefined();
    let check!: Promise<boolean>;
    await act(async () => {
      check = Promise.resolve(mockComposer.current!.onBeforeSubmit!());
      await Promise.resolve();
    });
    expect(mockComposer.current?.submitting).toBe(false);
    expect(mockComposer.current?.submissionDisabled).toBe(false);
    expect(mockComposer.current?.disabled).not.toBe(true);
    expect(onSubmit).not.toHaveBeenCalled();

    await act(async () => {
      resolvePreflight(false);
      expect(await check).toBe(false);
    });
    expect(mockComposer.current?.submitting).toBe(false);
    expect(onBeforeSubmit).toHaveBeenCalledOnce();
  });

  it.each([false, true])(
    "uses one shared Upload menu and submits the complete selection (inline: %s)",
    async (inline) => {
      const onSubmit = vi.fn();
      const upload = vi.fn(async (files: File[]) =>
        files.map((file) => ({
          path: `/uploads/${file.name}`,
          size: file.size,
        })),
      );
      mockEagerUpload.implementation = upload;
      await renderPopover({ inline, onSubmit });
      expect(mockComposer.current!.attachButton).toBeUndefined();
      expect(mockComposer.current!.contextMenuItems).toEqual([]);
      expect(mockComposer.current!.attachmentAdapter).toBeDefined();
      expect(mockComposer.current!.inlineTextAttachments).toBe(false);
      expect(mockComposer.current!.maxDocumentAttachmentBytes).toBe(
        4 * 1024 * 1024,
      );
      expect(container!.querySelector('input[hidden][type="file"]')).toBeNull();
      const files = [
        new File(["first"], "first.txt"),
        new File(["second"], "second.txt"),
      ];
      const input = container!.querySelector<HTMLInputElement>(
        '[data-testid="prompt-file-input"]',
      )!;
      await act(async () => {
        Object.defineProperty(input, "files", { value: files });
        input.dispatchEvent(new Event("change", { bubbles: true }));
      });
      expect(upload).not.toHaveBeenCalled();
      await act(async () =>
        mockComposer.current!.onSubmit("Keep batch", files, [], {}),
      );
      expect(upload).toHaveBeenCalledWith(files);
      expect(onSubmit).toHaveBeenCalledWith(
        "Keep batch",
        [
          { path: "/uploads/first.txt", size: 5 },
          { path: "/uploads/second.txt", size: 6 },
        ],
        {},
      );
    },
  );
  it("keeps only Upload file then Design in the context root, without assets or blank/template actions", async () => {
    await renderPopover({
      inline: true,
      onSkip: vi.fn(),
      contextMenuItems: [{ id: "design", label: "Design", children: [] }],
    });
    expect(
      mockComposer.current!.contextMenuItems?.map((item) => item.id),
    ).toEqual(["design"]);
    expect(mockComposer.current!.attachButton).toBeUndefined();
  });
  it("keeps Pick asset and Go to canvas out of the legacy attachment menu too", async () => {
    await renderPopover({ onSkip: vi.fn() });
    expect(mockComposer.current!.contextMenuItems).toEqual([]);
    expect(mockComposer.current!.attachButton).toBeUndefined();
    expect(container!.textContent).not.toContain("promptDialog.pickAsset");
    expect(document.body.textContent).not.toContain("promptDialog.goToCanvas");
  });
  it("keeps drafts, files and context editable while only submission is disabled", async () => {
    const onSubmit = vi.fn();
    const onRemoveContextItem = vi.fn();
    const props = {
      inline: true,
      onSubmit,
      contextMenuItems: [],
      contextItems: [
        { key: "reference", title: "Reference", context: "Source" },
      ],
      onRemoveContextItem,
    };
    await renderPopover({ ...props, submissionDisabled: true });
    const editor = container!.querySelector<HTMLTextAreaElement>(
      '[data-testid="prompt-editor"]',
    )!;
    const input = container!.querySelector<HTMLInputElement>(
      '[data-testid="prompt-file-input"]',
    )!;
    const submit = container!.querySelector<HTMLButtonElement>(
      '[data-testid="composer-submit"]',
    )!;
    expect(editor.disabled).toBe(false);
    expect(input.disabled).toBe(false);
    expect(submit.disabled).toBe(true);
    expect(mockComposer.current!.submissionDisabled).toBe(true);
    expect(mockComposer.current!.contextMenuItems).toEqual([]);
    expect(mockComposer.current!.contextItems).toEqual(props.contextItems);
    const file = new File(["brief"], "brief.txt", { type: "text/plain" });
    Object.defineProperty(input, "files", {
      configurable: true,
      value: [file],
    });
    await act(async () => {
      editor.value = "Draft before connecting";
      editor.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      mockComposer.current!.onRemoveContextItem!("reference");
      submit.click();
    });
    expect(onRemoveContextItem).toHaveBeenCalledWith("reference");
    expect(onSubmit).not.toHaveBeenCalled();
    await act(async () => {
      root!.render(
        <PromptPopover
          open
          onOpenChange={() => {}}
          title="Generate design"
          {...props}
          submissionDisabled={false}
        />,
      );
    });
    expect(editor.value).toBe("Draft before connecting");
    expect(submit.disabled).toBe(false);
    await act(async () => submit.click());
    expect(onSubmit).toHaveBeenCalledWith(
      "Draft before connecting",
      [{ path: "/uploads/brief.txt", size: 5 }],
      {},
    );
  });

  it("rejects failed quick-start handoffs without clearing typed draft, files, model, or frozen context", async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValueOnce(new Error("save failed"))
      .mockResolvedValueOnce(undefined);
    const onSubmitError = vi.fn();
    const freshContext = Object.freeze([
      {
        key: "reference",
        title: "Reference",
        context: "Fresh bounded reference",
        status: "ready" as const,
      },
    ]);
    const beforeSubmitContext = vi.fn().mockResolvedValue(freshContext);
    await renderPopover({
      inline: true,
      onSubmit,
      onSubmitError,
      beforeSubmitContext,
    });
    const editor = container!.querySelector<HTMLTextAreaElement>(
      '[data-testid="prompt-editor"]',
    )!;
    await act(async () => {
      editor.value = "Keep my typed draft";
      editor.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const file = new File(["reference"], "reference.png", {
      type: "image/png",
    });
    const input = container!.querySelector<HTMLInputElement>(
      '[data-testid="prompt-file-input"]',
    )!;
    Object.defineProperty(input, "files", {
      configurable: true,
      value: [file],
    });
    await act(async () =>
      input.dispatchEvent(new Event("change", { bubbles: true })),
    );
    const options = {
      model: "selected-model",
      engine: "selected-engine",
      effort: "high",
      contextItems: [
        { key: "reference", title: "Reference", context: "Previous reference" },
      ],
    };
    await act(async () => {
      await expect(
        mockComposer.current!.onSubmit(
          "Localized quick start",
          [file],
          [],
          options,
        ),
      ).rejects.toThrow("save failed");
    });
    expect(editor.value).toBe("Keep my typed draft");
    expect(
      container!.querySelector('[data-testid="remove-file"]')?.textContent,
    ).toBe("reference.png");
    expect(onSubmitError).toHaveBeenCalledOnce();
    expect(onSubmit).toHaveBeenCalledWith(
      "Localized quick start",
      [{ path: "/uploads/reference.png", size: 9 }],
      { ...options, contextItems: freshContext },
    );
    expect(beforeSubmitContext).toHaveBeenCalledWith(options.contextItems);
    await act(async () => {
      await mockComposer.current!.onSubmit(
        "Keep my typed draft",
        [file],
        [],
        options,
      );
    });
    expect(onSubmit).toHaveBeenLastCalledWith(
      "Keep my typed draft",
      [{ path: "/uploads/reference.png", size: 9 }],
      { ...options, contextItems: freshContext },
    );
  });

  it("does not restore the generated sentinel after a file-only submit fails", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error("submit failed"));
    await renderPopover({ onSubmit });
    const file = new File(["%PDF"], "brief.pdf", { type: "application/pdf" });

    await act(async () => {
      await expect(
        mockComposer.current?.onSubmit(
          "Use the attached context.",
          [file],
          [],
          {},
        ),
      ).rejects.toThrow("submit failed");
    });

    expect(mockComposer.current?.initialText).toBe("");
  });

  it("rejects a combined over-limit selection before uploading attached batches", async () => {
    const onSubmit = vi.fn();
    const beforeSubmitContext = vi.fn();
    const upload = vi.fn(async (files: File[]) =>
      files.map((file) => ({ path: `/uploads/${file.name}`, size: file.size })),
    );
    mockEagerUpload.implementation = upload;
    await renderPopover({ inline: true, onSubmit, beforeSubmitContext });
    const files = [
      new File([new Uint8Array(3 * 1024 * 1024)], "first.tsx"),
      new File([new Uint8Array(2 * 1024 * 1024)], "second.tsx"),
    ];
    await act(async () => {
      mockComposer.current!.onAttachmentsChange!([files[0]]);
      mockComposer.current!.onAttachmentsChange!(files);
    });
    expect(upload).not.toHaveBeenCalled();
    await act(async () => {
      await expect(
        mockComposer.current!.onSubmit("Keep the draft", files, [], {}),
      ).rejects.toThrow("promptDialog.attachmentsTooLarge");
    });
    expect(upload).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith(
      'promptDialog.attachmentsTooLarge:{"max":4}',
    );
    expect(onSubmit).not.toHaveBeenCalled();
    expect(beforeSubmitContext).not.toHaveBeenCalled();
    expect(
      container!.querySelector<HTMLTextAreaElement>(
        '[data-testid="prompt-editor"]',
      )!.value,
    ).toBe("Keep the draft");
  });

  it.each([
    {
      label: "fractional",
      size: 1.5,
      message: "promptDialog.failedToUploadFile",
    },
    {
      label: "negative",
      size: -1,
      message: "promptDialog.failedToUploadFile",
    },
    {
      label: "over-limit",
      size: MAX_UPLOAD_BYTES + 1,
      message: 'promptDialog.attachmentsTooLarge:{"max":4}',
    },
  ])(
    "reports $label upload response sizes accurately",
    async ({ size, message }) => {
      const onSubmit = vi.fn();
      mockEagerUpload.implementation = async (files) =>
        files.map((file) => ({ path: `/uploads/${file.name}`, size }));
      await renderPopover({ inline: true, onSubmit });
      const file = new File(["note"], "brief.txt", { type: "text/plain" });

      await act(async () => {
        await expect(
          mockComposer.current!.onSubmit("Keep the draft", [file], [], {}),
        ).rejects.toThrow(message);
      });

      expect(toastError).toHaveBeenCalledWith(message);
      expect(onSubmit).not.toHaveBeenCalled();
    },
  );

  it("budgets image payloads across batches and uploads the full selection once", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    mockEagerUpload.useUploadCallback = true;
    mockPreparePromptImageAttachment.mockImplementation(
      async (file: File, maxDataUrlBytes: number) => ({
        file: new File([new Uint8Array(16)], file.name, { type: file.type }),
        dataUrl: "x".repeat(maxDataUrlBytes),
      }),
    );
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (_input, init) => {
        const uploadedFiles = (init?.body as FormData)
          .getAll("files")
          .filter((value): value is File => value instanceof File);
        return {
          ok: true,
          json: async () =>
            uploadedFiles.map((file) => ({
              path: `/uploads/${file.name}`,
              originalName: file.name,
              filename: file.name,
              type: file.type,
              size: file.size,
            })),
        } as Response;
      });
    await renderPopover({ inline: true, onSubmit });
    const images = ["one.png", "two.png", "three.png", "four.png"].map(
      (name) => new File([new Uint8Array(32)], name, { type: "image/png" }),
    );

    await act(async () => {
      mockComposer.current!.onAttachmentsChange!([images[0], images[1]]);
      mockComposer.current!.onAttachmentsChange!(images);
    });
    expect(fetchMock).not.toHaveBeenCalled();

    await act(async () =>
      mockComposer.current!.onSubmit("Use every reference", images, [], {}),
    );

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(mockPreparePromptImageAttachment).toHaveBeenCalledTimes(4);
    for (const file of images) {
      expect(mockPreparePromptImageAttachment).toHaveBeenCalledWith(
        file,
        750_000,
      );
    }
    const submitted = onSubmit.mock.calls[0]?.[1] as Array<{
      dataUrl?: string;
    }>;
    expect(submitted.map((file) => file.dataUrl?.length)).toEqual([
      750_000, 750_000, 750_000, 750_000,
    ]);
    expect(
      submitted.reduce((sum, file) => sum + (file.dataUrl?.length ?? 0), 0),
    ).toBe(3_000_000);
  });

  it("uploads selections above the per-request file cap in ordered batches", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    mockEagerUpload.useUploadCallback = true;
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (_input, init) => {
        const files = (init?.body as FormData)
          .getAll("files")
          .filter((value): value is File => value instanceof File);
        return {
          ok: true,
          json: async () =>
            files.map((file) => ({
              path: `/uploads/${file.name}`,
              originalName: file.name,
              filename: file.name,
              type: file.type,
              size: file.size,
            })),
        } as Response;
      });
    await renderPopover({ inline: true, onSubmit });
    const files = Array.from(
      { length: 21 },
      (_, index) =>
        new File([`note ${index}`], `note-${index}.txt`, {
          type: "text/plain",
        }),
    );

    await act(async () =>
      mockComposer.current!.onSubmit("Use all files", files, [], {}),
    );

    const batches = fetchMock.mock.calls.map(([, init]) =>
      (init?.body as FormData).getAll("files"),
    );
    expect(batches.map((batch) => batch.length)).toEqual([20, 1]);
    expect(
      (onSubmit.mock.calls[0]?.[1] as Array<{ originalName: string }>).map(
        (file) => file.originalName,
      ),
    ).toEqual(files.map((file) => file.name));
  });

  it("preserves a small reference image when a document crosses the request byte limit", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    mockEagerUpload.useUploadCallback = true;
    const image = new File([new Uint8Array(500_000)], "reference.png", {
      type: "image/png",
    });
    const dataUrl = "data:image/png;base64,cmVmZXJlbmNl";
    mockPreparePromptImageAttachment.mockResolvedValue({
      file: image,
      dataUrl,
    });
    const document = new File([new Uint8Array(3_700_000)], "brief.pptx", {
      type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    });
    const batches: Array<Array<{ name: string; size: number }>> = [];
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (_input, init) => {
        const files = (init?.body as FormData)
          .getAll("files")
          .filter((value): value is File => value instanceof File);
        batches.push(
          files.map((file) => ({ name: file.name, size: file.size })),
        );
        return {
          ok: true,
          json: async () =>
            files.map((file) => ({
              path: `/uploads/${file.name}`,
              originalName: file.name,
              filename: file.name,
              type: file.type,
              size: file.size,
            })),
        } as Response;
      });
    await renderPopover({ inline: true, onSubmit });

    await act(async () =>
      mockComposer.current!.onSubmit(
        "Match this reference",
        [image, document],
        [],
        {},
      ),
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(batches).toEqual([
      [{ name: "reference.png", size: image.size }],
      [{ name: "brief.pptx", size: document.size }],
    ]);
    expect(batches.every((batch) => batch[0]!.size <= MAX_UPLOAD_BYTES)).toBe(
      true,
    );
    expect(mockPreparePromptImageAttachment).toHaveBeenCalledWith(
      image,
      1_250_000,
    );
    expect(
      (onSubmit.mock.calls[0]?.[1] as Array<{ dataUrl?: string }>)[0]?.dataUrl,
    ).toBe(dataUrl);
  });

  it("cleans up successful upload batches when a later batch fails", async () => {
    const onSubmit = vi.fn();
    mockEagerUpload.useUploadCallback = true;
    const deletedPaths: string[] = [];
    let postCount = 0;
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (_input, init) => {
        if (init?.method === "DELETE") {
          deletedPaths.push(JSON.parse(String(init.body)).path as string);
          return { ok: true, status: 200 } as Response;
        }
        postCount++;
        if (postCount > 1) {
          return {
            ok: false,
            status: 503,
            json: async () => ({ error: "second batch failed" }),
          } as Response;
        }
        const files = (init?.body as FormData)
          .getAll("files")
          .filter((value): value is File => value instanceof File);
        return {
          ok: true,
          json: async () =>
            files.map((file) => ({
              path: `/uploads/${file.name}`,
              originalName: file.name,
              filename: file.name,
              type: file.type,
              size: file.size,
            })),
        } as Response;
      });
    await renderPopover({ inline: true, onSubmit });
    const files = Array.from(
      { length: 21 },
      (_, index) =>
        new File([`note ${index}`], `note-${index}.txt`, {
          type: "text/plain",
        }),
    );

    await act(async () => {
      await expect(
        mockComposer.current!.onSubmit("Keep the draft", files, [], {}),
      ).rejects.toThrow("second batch failed");
    });

    expect(fetchMock).toHaveBeenCalledTimes(22);
    expect(deletedPaths).toEqual(
      files.slice(0, 20).map((file) => `/uploads/${file.name}`),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("batches optimized image and document uploads under the request limit", async () => {
    const onSubmit = vi.fn();
    mockEagerUpload.useUploadCallback = true;
    mockPreparePromptImageAttachment.mockImplementation(async (file: File) => ({
      file: new File([new Uint8Array(900_000)], file.name, {
        type: file.type,
      }),
      dataUrl: "x".repeat(1_200_000),
    }));
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (_input, init) => {
        const files = (init?.body as FormData)
          .getAll("files")
          .filter((file): file is File => file instanceof File);
        return {
          ok: true,
          json: async () =>
            files.map((file) => ({
              path: `/uploads/${file.name}`,
              originalName: file.name,
              filename: file.name,
              type: file.type,
              size: file.size,
            })),
        } as Response;
      });
    await renderPopover({ inline: true, onSubmit });
    const firstImage = new File(["image"], "first.png", {
      type: "image/png",
    });
    const secondImage = new File(["image"], "second.png", {
      type: "image/png",
    });
    const document = new File([new Uint8Array(2_500_000)], "notes.txt", {
      type: "text/plain",
    });

    await act(async () => {
      mockComposer.current!.onAttachmentsChange!([firstImage]);
      mockComposer.current!.onAttachmentsChange!([
        firstImage,
        secondImage,
        document,
      ]);
    });
    expect(mockPreparePromptImageAttachment).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();

    await act(async () => {
      await mockComposer.current!.onSubmit(
        "Use these references",
        [firstImage, secondImage, document],
        [],
        {},
      );
    });

    expect(mockPreparePromptImageAttachment).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const batches = fetchMock.mock.calls.map(([, init]) =>
      (init?.body as FormData)
        .getAll("files")
        .filter((file): file is File => file instanceof File)
        .map((file) => ({ name: file.name, size: file.size })),
    );
    expect(batches).toEqual([
      [
        { name: "first.png", size: 900_000 },
        { name: "second.png", size: 900_000 },
      ],
      [{ name: "notes.txt", size: 2_500_000 }],
    ]);
    const submitted = onSubmit.mock.calls[0]?.[1] as Array<{
      dataUrl?: string;
    }>;
    expect(submitted.map((file) => file.dataUrl?.length)).toEqual([
      1_200_000,
      1_200_000,
      undefined,
    ]);
    expect(toastError).not.toHaveBeenCalled();
  });

  it("keeps rejected staged files removable without resubmitting the rejected file", async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValueOnce(new Error("Host rejected attachment"));
    await renderPopover({ inline: true, onSubmit });
    const file = new File(["source"], "app.tsx", {
      type: "application/octet-stream",
    });
    const input = container!.querySelector<HTMLInputElement>(
      '[data-testid="prompt-file-input"]',
    )!;
    Object.defineProperty(input, "files", { value: [file] });
    await act(async () =>
      input.dispatchEvent(new Event("change", { bubbles: true })),
    );
    await act(async () => {
      await expect(
        mockComposer.current!.onSubmit("Preserve draft", [file], [], {}),
      ).rejects.toThrow("Host rejected attachment");
    });
    const remove = container!.querySelector<HTMLButtonElement>(
      '[data-testid="remove-file"]',
    )!;
    expect(remove.textContent).toBe("app.tsx");
    await act(async () => remove.click());
    expect(container!.querySelector('[data-testid="remove-file"]')).toBeNull();
    onSubmit.mockResolvedValue(undefined);
    await act(async () =>
      container!
        .querySelector<HTMLButtonElement>('[data-testid="composer-submit"]')!
        .click(),
    );
    expect(onSubmit).toHaveBeenLastCalledWith("Preserve draft", [], {});
  });

  it("does not hand off an upload or restore old text into a different identity", async () => {
    let resolveUpload!: (files: Array<{ path: string; size: number }>) => void;
    mockEagerUpload.implementation = () =>
      new Promise((resolve) => {
        resolveUpload = resolve;
      });
    const onSubmit = vi.fn();
    const onOpenChange = vi.fn();
    await renderPopover({
      inline: true,
      submissionIdentity: "first",
      onSubmit,
    });
    const file = new File(["reference"], "reference.png");
    let pending!: Promise<void>;
    await act(async () => {
      pending = Promise.resolve(
        mockComposer.current!.onSubmit("Private draft", [file], [], {}),
      );
    });
    const rejection = expect(pending).rejects.toThrow();
    await act(async () =>
      root!.render(
        <PromptPopover
          inline
          open
          title="Generate design"
          submissionIdentity="second"
          initialText="New account draft"
          initialTextKey={1}
          onOpenChange={onOpenChange}
          onSubmit={onSubmit}
        />,
      ),
    );
    await act(async () =>
      resolveUpload([{ path: "/uploads/reference.png", size: 9 }]),
    );
    await rejection;
    expect(onSubmit).not.toHaveBeenCalled();
    expect(
      container!.querySelector<HTMLTextAreaElement>(
        '[data-testid="prompt-editor"]',
      )?.value,
    ).toBe("New account draft");
  });
  it("seeds and focuses the shared composer without losing selected attachments", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onOpenChange = vi.fn();
    const composerRef = createRef<{ focus: () => void }>();
    await renderPopover({
      inline: true,
      draftScope: "design:new:0",
      onSubmit,
      onOpenChange,
      composerRef,
    });
    const editor = container!.querySelector<HTMLTextAreaElement>(
      '[data-testid="prompt-editor"]',
    )!;
    const fileInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="prompt-file-input"]',
    )!;
    const file = new File(["image"], "reference.png", { type: "image/png" });
    Object.defineProperty(fileInput, "files", {
      configurable: true,
      value: [file],
    });
    await act(async () =>
      fileInput.dispatchEvent(new Event("change", { bubbles: true })),
    );

    await act(async () => {
      root!.render(
        <PromptPopover
          inline
          open
          title="Generate design"
          draftScope="design:new:0"
          onSubmit={onSubmit}
          onOpenChange={onOpenChange}
          composerRef={composerRef as never}
          placeholder="Adapt the selected template"
          initialText="Un tableau de bord"
          initialTextKey={1}
        />,
      );
      await Promise.resolve();
    });
    composerRef.current?.focus();
    expect(container!.querySelector('[data-testid="prompt-editor"]')).toBe(
      editor,
    );
    expect(editor.value).toBe("Un tableau de bord");
    expect(document.activeElement).toBe(editor);
    expect(
      container!
        .querySelector('[data-testid="prompt-composer"]')
        ?.getAttribute("data-layout-variant"),
    ).toBe("hero");
    expect(onSubmit).not.toHaveBeenCalled();
    await act(async () =>
      container!
        .querySelector<HTMLButtonElement>('[data-testid="composer-submit"]')
        ?.click(),
    );
    expect(onSubmit).toHaveBeenCalledWith(
      "Un tableau de bord",
      [{ path: "/uploads/reference.png", size: 5 }],
      expect.anything(),
    );
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("restores a failed inline submission and accepts the next seed without closing", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error("offline"));
    const onOpenChange = vi.fn();
    await renderPopover({
      inline: true,
      onSubmit,
      onOpenChange,
      initialText: "First draft",
      initialTextKey: 1,
    });
    await act(async () =>
      container!
        .querySelector<HTMLButtonElement>('[data-testid="composer-submit"]')
        ?.click(),
    );
    expect(toastError).toHaveBeenCalledWith("offline");
    expect(
      container!.querySelector<HTMLTextAreaElement>(
        '[data-testid="prompt-editor"]',
      )?.value,
    ).toBe("First draft");
    expect(onOpenChange).not.toHaveBeenCalled();
    await act(async () =>
      root!.render(
        <PromptPopover
          inline
          open
          title="Generate design"
          onSubmit={onSubmit}
          onOpenChange={onOpenChange}
          initialText="Second draft"
          initialTextKey={2}
        />,
      ),
    );
    expect(
      container!.querySelector<HTMLTextAreaElement>(
        '[data-testid="prompt-editor"]',
      )?.value,
    ).toBe("Second draft");
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("does not replace a newer starter when an older submission fails late", async () => {
    let rejectSubmit!: (error: Error) => void;
    const pendingSubmit = new Promise<void>((_resolve, reject) => {
      rejectSubmit = reject;
    });
    const onSubmit = vi.fn(() => pendingSubmit);
    const onOpenChange = vi.fn();
    await renderPopover({
      inline: true,
      onSubmit,
      onOpenChange,
      initialText: "First draft",
      initialTextKey: 1,
    });
    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="composer-submit"]')
        ?.click();
    });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    await act(async () => {
      root!.render(
        <PromptPopover
          inline
          open
          title="Generate design"
          onSubmit={onSubmit}
          onOpenChange={onOpenChange}
          initialText="Second draft"
          initialTextKey={2}
        />,
      );
    });
    await act(async () => {
      rejectSubmit(new Error("late failure"));
    });
    expect(toastError).toHaveBeenCalledWith("late failure");
    expect(
      container!.querySelector<HTMLTextAreaElement>(
        '[data-testid="prompt-editor"]',
      )?.value,
    ).toBe("Second draft");
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});

describe("PromptPopover draft isolation", () => {
  it("scopes the composer draft key to this popover's title by default", async () => {
    await renderPopover({ title: "Tweak design" });
    const composer = container!.querySelector(
      '[data-testid="prompt-composer"]',
    );
    expect(composer?.getAttribute("data-draft-scope")).toBe(
      "Tweak design:org-a",
    );
  });

  it("keeps host prompts anonymous without querying the active org", async () => {
    await renderPopover({ scopeDraftsToOrg: false });
    const composer = container!.querySelector(
      '[data-testid="prompt-composer"]',
    );

    expect(mockOrgQueryOptions.values).toContainEqual({ enabled: false });
    expect(composer?.getAttribute("data-draft-scope")).toBe(
      "Generate design:anonymous",
    );
  });

  it("prefers an explicit draftScope over the title default", async () => {
    await renderPopover({
      title: "Generate design",
      draftScope: "design:abc123:generate",
    });
    const composer = container!.querySelector(
      '[data-testid="prompt-composer"]',
    );
    expect(composer?.getAttribute("data-draft-scope")).toBe(
      "design:abc123:generate:org-a",
    );
  });

  it("changes the draft key when the active account switches, so a draft never leaks across accounts", async () => {
    mockActiveOrg.current = { orgId: "org-a" };
    await renderPopover({ title: "New design" });
    const composerBefore = container!.querySelector(
      '[data-testid="prompt-composer"]',
    );
    expect(composerBefore?.getAttribute("data-draft-scope")).toBe(
      "New design:org-a",
    );

    mockActiveOrg.current = { orgId: "org-b" };
    await act(async () => {
      root!.render(
        <PromptPopover
          open
          onOpenChange={() => {}}
          title="New design"
          onSubmit={() => {}}
        />,
      );
    });

    const composerAfter = container!.querySelector(
      '[data-testid="prompt-composer"]',
    );
    expect(composerAfter?.getAttribute("data-draft-scope")).toBe(
      "New design:org-b",
    );
  });

  it("never falls back to the unscoped title key while the org query is still pending", async () => {
    mockOrgPending.current = true;
    mockActiveOrg.current = undefined;
    await renderPopover({ title: "New design" });
    const composer = container!.querySelector(
      '[data-testid="prompt-composer"]',
    );
    expect(composer?.getAttribute("data-draft-scope")).not.toBe("New design");
    expect(composer?.getAttribute("data-draft-scope")).toBe(
      "New design:pending",
    );
  });

  it("scopes users with no active org distinctly from both the pending and unscoped keys", async () => {
    mockOrgPending.current = false;
    mockActiveOrg.current = { orgId: null };
    await renderPopover({ title: "New design" });
    const composer = container!.querySelector(
      '[data-testid="prompt-composer"]',
    );
    expect(composer?.getAttribute("data-draft-scope")).toBe("New design:none");
  });

  it("keeps the inline composer disabled until its organization draft scope settles", async () => {
    mockOrgPending.current = true;
    mockActiveOrg.current = undefined;
    await renderPopover({ title: "New design", inline: true });
    expect(mockComposer.current?.disabled).toBe(true);

    mockOrgPending.current = false;
    mockActiveOrg.current = { orgId: "org-a" };
    await act(async () => {
      root!.render(
        <PromptPopover
          open
          inline
          onOpenChange={() => {}}
          title="New design"
          onSubmit={() => {}}
        />,
      );
    });
    expect(mockComposer.current?.disabled).toBe(false);
    expect(mockComposer.current?.draftScope).toBe("New design:org-a");
  });

  it("does not block an anonymous inline composer on the organization query", async () => {
    mockOrgPending.current = true;
    await renderPopover({ inline: true, scopeDraftsToOrg: false });
    expect(mockComposer.current?.disabled).toBe(false);
  });
});

describe("PromptPopover submit failure recovery", () => {
  it("restores the typed prompt into the composer instead of losing it when onSubmit rejects", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error("network down"));
    await renderPopover({ onSubmit });

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="composer-submit"]')
        ?.click();
    });
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(toastError).toHaveBeenCalledWith("network down");

    const composer = container!.querySelector(
      '[data-testid="prompt-composer"]',
    );
    expect(composer?.getAttribute("data-initial-text")).toBe(
      "  hello world  \n",
    );
    expect(composer?.getAttribute("data-initial-text-key")).not.toBe("");
    expect(composer?.getAttribute("data-initial-text-key")).not.toBe("0");
  });

  it.each([false, true])(
    "restores an empty prompt when a file-only submission fails (inline %s)",
    async (inline) => {
      const onSubmit = vi.fn().mockRejectedValue(new Error("network down"));
      await renderPopover({ onSubmit, inline });

      await act(async () => {
        await Promise.resolve(
          mockComposer.current?.onSubmit(
            ATTACHMENT_ONLY_MESSAGE,
            [new File(["brief"], "brief.pdf", { type: "application/pdf" })],
            [],
            {},
          ),
        ).catch(() => {});
      });

      expect(onSubmit).toHaveBeenCalledTimes(1);
      const composer = container?.querySelector(
        '[data-testid="prompt-composer"]',
      );
      expect(composer?.getAttribute("data-initial-text")).toBe("");
      expect(composer?.getAttribute("data-initial-text-key")).toMatch(
        /^restore:/,
      );
    },
  );

  it.each([false, true])(
    "restores typed text that matches the generated message (inline %s)",
    async (inline) => {
      const onSubmit = vi.fn().mockRejectedValue(new Error("network down"));
      await renderPopover({ onSubmit, inline });
      await act(async () => {
        mockComposer.current?.onTextChange?.(ATTACHMENT_ONLY_MESSAGE);
      });

      await act(async () => {
        await Promise.resolve(
          mockComposer.current?.onSubmit(
            ATTACHMENT_ONLY_MESSAGE,
            [new File(["brief"], "brief.pdf", { type: "application/pdf" })],
            [],
            {},
          ),
        ).catch(() => {});
      });

      expect(
        container
          ?.querySelector('[data-testid="prompt-composer"]')
          ?.getAttribute("data-initial-text"),
      ).toBe(ATTACHMENT_ONLY_MESSAGE);
    },
  );

  it("does not surface a restore when onSubmit succeeds", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    await renderPopover({ onSubmit });

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="composer-submit"]')
        ?.click();
    });
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(toastError).not.toHaveBeenCalled();
    const composer = container!.querySelector(
      '[data-testid="prompt-composer"]',
    );
    expect(composer?.getAttribute("data-initial-text")).toBe("");
  });
});

describe("PromptPopover attachment editing", () => {
  it("waits to upload until submit while keeping typing available", async () => {
    let resolveUpload!: (files: Array<{ path: string; size: number }>) => void;
    const uploadPending = new Promise<Array<{ path: string; size: number }>>(
      (resolve) => {
        resolveUpload = resolve;
      },
    );
    const upload = vi.fn(() => uploadPending);
    mockEagerUpload.implementation = upload;
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    await renderPopover({ onSubmit });

    const fileInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="prompt-file-input"]',
    );
    const file = new File(["image"], "hero.png", { type: "image/png" });
    Object.defineProperty(fileInput, "files", {
      configurable: true,
      value: [file],
    });
    await act(async () => {
      fileInput?.dispatchEvent(new Event("change", { bubbles: true }));
      await Promise.resolve();
    });
    expect(upload).not.toHaveBeenCalled();

    const editor = container!.querySelector<HTMLTextAreaElement>(
      '[data-testid="prompt-editor"]',
    );
    expect(editor?.disabled).toBe(false);
    await act(async () => {
      if (!editor) throw new Error("prompt editor was not rendered");
      editor.value = "keep typing";
      editor.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(editor?.value).toBe("keep typing");

    await act(async () => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="composer-submit"]')
        ?.click();
      await Promise.resolve();
    });
    expect(upload).toHaveBeenCalledWith([file]);
    expect(onSubmit).not.toHaveBeenCalled();

    await act(async () => {
      resolveUpload([{ path: "/uploads/hero.png", size: 5 }]);
      await uploadPending;
    });
    expect(onSubmit).toHaveBeenCalledWith(
      "keep typing",
      [{ path: "/uploads/hero.png", size: 5 }],
      expect.anything(),
    );
  });
});

describe("PromptPopover skip affordance", () => {
  it("does not expose a generic Go to canvas action when no semantic action is named", async () => {
    await renderPopover({ onSkip: vi.fn() });
    const skipButton = Array.from(container!.querySelectorAll("button")).find(
      (btn) => btn.textContent === "promptDialog.goToCanvas",
    );
    expect(skipButton).toBeUndefined();
  });

  it("uses an explicit skipLabel over the localized default", async () => {
    await renderPopover({ onSkip: vi.fn(), skipLabel: "Not now" });
    const skipButton = Array.from(container!.querySelectorAll("button")).find(
      (btn) => btn.textContent === "Not now",
    );
    expect(skipButton).toBeTruthy();
  });

  it("does not duplicate the blank start as a corner action", async () => {
    await renderPopover({
      offerStartChoice: true,
      onSkip: vi.fn(),
      skipLabel: "Start from scratch",
    });

    expect(container!.querySelector("[data-start-with-ai]")).toBeTruthy();
    expect(container!.querySelector("[data-start-blank-canvas]")).toBeTruthy();
    expect(
      Array.from(container!.querySelectorAll("button")).some(
        (button) => button.textContent === "Start from scratch",
      ),
    ).toBe(false);
  });

  it("keeps the inline skip hidden unless the caller opts in", async () => {
    await renderPopover({
      inline: true,
      onSkip: vi.fn(),
      skipLabel: "Go to canvas",
    });

    expect(
      Array.from(container!.querySelectorAll("button")).some(
        (button) => button.textContent === "Go to canvas",
      ),
    ).toBe(false);
  });

  it("shows an opted-in inline skip and keeps the composer mounted", async () => {
    const onSkip = vi.fn().mockResolvedValue(false);
    const onOpenChange = vi.fn();
    await renderPopover({
      inline: true,
      showInlineSkip: true,
      onSkip,
      onOpenChange,
      skipLabel: "Go to canvas",
    });
    const skipButton = Array.from(container!.querySelectorAll("button")).find(
      (button) => button.textContent === "Go to canvas",
    );

    expect(skipButton).toBeTruthy();
    expect(skipButton?.parentElement?.className).not.toContain("border-t");
    expect(
      container!.querySelector('[data-testid="prompt-composer"]'),
    ).toBeTruthy();

    await act(async () => {
      skipButton?.click();
      await Promise.resolve();
    });

    expect(onSkip).toHaveBeenCalledOnce();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(
      container!.querySelector('[data-testid="prompt-composer"]'),
    ).toBeTruthy();
  });

  it("fires once and closes once after an async skip succeeds", async () => {
    let resolveSkip: (() => void) | undefined;
    const onSkip = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveSkip = resolve;
        }),
    );
    const onOpenChange = vi.fn();
    await renderPopover({ onSkip, onOpenChange, skipLabel: "Use template" });
    const skipButton = Array.from(container!.querySelectorAll("button")).find(
      (btn) => btn.textContent === "Use template",
    );

    await act(async () => {
      skipButton?.click();
      skipButton?.click();
      await Promise.resolve();
    });

    expect(onSkip).toHaveBeenCalledTimes(1);
    expect(onOpenChange).not.toHaveBeenCalled();

    await act(async () => {
      resolveSkip?.();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("stays open and allows retry when an async skip fails", async () => {
    const onSkip = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error("create failed"))
      .mockResolvedValueOnce(undefined);
    const onOpenChange = vi.fn();
    await renderPopover({ onSkip, onOpenChange, skipLabel: "Use template" });
    const findSkipButton = () =>
      Array.from(container!.querySelectorAll("button")).find(
        (btn) => btn.textContent === "Use template",
      );

    await act(async () => {
      findSkipButton()?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onOpenChange).not.toHaveBeenCalled();
    expect(findSkipButton()?.disabled).toBe(false);
    expect(
      container!.querySelector('[data-testid="prompt-composer"]'),
    ).toBeTruthy();

    await act(async () => {
      findSkipButton()?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onSkip).toHaveBeenCalledTimes(2);
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("does not close after a successful skip that already navigated", async () => {
    const onSkip = vi.fn().mockResolvedValue(false);
    const onOpenChange = vi.fn();
    await renderPopover({ onSkip, onOpenChange, skipLabel: "Use template" });
    const skipButton = Array.from(container!.querySelectorAll("button")).find(
      (btn) => btn.textContent === "Use template",
    );

    await act(async () => {
      skipButton?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onSkip).toHaveBeenCalledTimes(1);
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});

describe("PromptPopover template picker", () => {
  const templates = [
    {
      id: "built-in-template",
      title: "Built-in launch",
      isBuiltIn: true,
      previewHtml: "<main>Built in</main>",
    },
    {
      id: "saved-template",
      title: "Saved campaign",
      isBuiltIn: false,
      previewHtml: "<main>Saved</main>",
    },
  ];

  it("shows the selected preview, name, badge, and grouped saved-first options", async () => {
    await renderPopover({
      templateOptions: templates,
      selectedTemplateId: "built-in-template",
      onTemplateChange: vi.fn(),
    });

    const trigger = container!.querySelector("[data-template-picker-trigger]");
    expect(trigger?.textContent).toContain(
      "promptDialog.template · Built-in launch",
    );
    expect(trigger?.textContent).toContain("promptDialog.builtIn");
    expect(
      trigger?.querySelector('[data-template-preview="Built-in launch"]'),
    ).toBeTruthy();

    const text = container!.textContent ?? "";
    expect(text.indexOf("promptDialog.blank")).toBeLessThan(
      text.indexOf("promptDialog.yourTemplates"),
    );
    expect(text.indexOf("promptDialog.yourTemplates")).toBeLessThan(
      text.indexOf("Saved campaign"),
    );
    expect(text.indexOf("Saved campaign")).toBeLessThan(
      text.indexOf("promptDialog.builtInTemplates"),
    );
    expect(text.indexOf("promptDialog.builtInTemplates")).toBeLessThan(
      text.lastIndexOf("Built-in launch"),
    );
  });

  it("selects both saved and built-in templates through the shared control", async () => {
    const onTemplateChange = vi.fn();
    await renderPopover({
      templateOptions: templates,
      selectedTemplateId: null,
      onTemplateChange,
    });

    await act(async () => {
      container!
        .querySelector<HTMLElement>('[data-template-option="saved-template"]')
        ?.click();
    });
    expect(onTemplateChange).toHaveBeenCalledWith("saved-template");

    await act(async () => {
      container!
        .querySelector<HTMLElement>(
          '[data-template-option="built-in-template"]',
        )
        ?.click();
    });
    expect(onTemplateChange).toHaveBeenCalledWith("built-in-template");
  });
});
