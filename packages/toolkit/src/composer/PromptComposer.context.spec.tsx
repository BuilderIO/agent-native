// @vitest-environment happy-dom

import { getByRole } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import type { Editor } from "@tiptap/core";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  PromptComposer,
  type PromptComposerFile,
  type PromptComposerProps,
} from "./PromptComposer.js";
import {
  ComposerRuntimeAdaptersProvider,
  type AgentChatContextItem,
} from "./runtime-adapters.js";
import type { TiptapComposerHandle } from "./TiptapComposer.js";

let container: HTMLDivElement;
let root: Root;

function popperPosition(panel: HTMLElement): { x: number; y: number } | null {
  const match = panel.parentElement?.style.transform.match(
    /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/,
  );
  return match ? { x: Number(match[1]), y: Number(match[2]) } : null;
}

function KeyedStaleIndexBoundary({
  resetKey,
  children,
}: {
  resetKey: string;
  children: React.ReactNode;
}) {
  return <React.Fragment key={resetKey}>{children}</React.Fragment>;
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("", { status: 200 })),
  );
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe("controlled composer context", () => {
  it("keeps the editor mounted while the host echoes each edit as initial text", async () => {
    const composerRef = React.createRef<TiptapComposerHandle>();
    const onSubmit = vi.fn();
    const EchoingPrompt = () => {
      const [text, setText] = React.useState("");
      return (
        <ComposerRuntimeAdaptersProvider
          adapters={{
            agentChat: {
              StaleIndexBoundary: KeyedStaleIndexBoundary,
            },
          }}
        >
          <PromptComposer
            composerRef={composerRef}
            onSubmit={onSubmit}
            initialText={text}
            initialTextKey="stable-while-typing"
            onTextChange={setText}
            showModelSelector={false}
            modelStatusChecksEnabled={false}
            includeDefaultSlashSkills={false}
            voiceEnabled={false}
          />
        </ComposerRuntimeAdaptersProvider>
      );
    };

    await act(async () => root.render(<EchoingPrompt />));
    const editor = container.querySelector<HTMLElement>(".ProseMirror")!;
    expect(editor).not.toBeNull();

    await act(async () => composerRef.current!.setText("typed at the end"));

    expect(container.querySelector(".ProseMirror")).toBe(editor);
    expect(editor.textContent).toBe("typed at the end");
  });

  it("uses the shared upload menu without host entries and retains the explicit hidden mode", async () => {
    await mount();
    const trigger = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Add context"]',
    )!;
    expect(trigger).not.toBeNull();
    await act(async () =>
      trigger.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
      ),
    );
    const menu = document.querySelector('[role="menu"]')!;
    expect(menu.querySelector('[role="searchbox"]')).toBeNull();
    expect(menu.textContent).toContain("Files and images");
    expect(menu.textContent).toContain("Add context");
    await act(async () =>
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      ),
    );
    await mount({ plusMenuMode: "hidden" });
    expect(
      container.querySelector('button[aria-label="Add context"]'),
    ).toBeNull();
  });
  // Types like a browser: the editor's keydown handlers run first, and only a
  // key they leave unhandled reaches the document.
  async function typeInto(editor: HTMLElement, text: string) {
    const { view } = (editor as HTMLElement & { editor: Editor }).editor;
    for (const key of text) {
      await act(async () => {
        const event = new KeyboardEvent("keydown", {
          key,
          bubbles: true,
          cancelable: true,
        });
        editor.dispatchEvent(event);
        if (!event.defaultPrevented)
          view.dispatch(view.state.tr.insertText(key));
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    }
  }
  async function pressEnter(editor: HTMLElement) {
    await pressKey(editor, "Enter");
  }
  async function pressKey(editor: HTMLElement, key: string) {
    await act(async () => {
      editor.dispatchEvent(
        new KeyboardEvent("keydown", {
          key,
          bubbles: true,
          cancelable: true,
        }),
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
  const slidesAgent = {
    id: "agent:slides",
    label: "Slides",
    description: "Presentations in this workspace",
    section: "Connected Agents",
    source: "agent",
    refType: "agent",
    refId: "slides",
    refPath: "https://slides.example.test",
  };

  it("keeps a typed @ address as text and submits it", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response('{"items":[]}\n', { status: 200 })),
    );
    const { onSubmit } = await mount({
      initialText: "",
      contextMenuItems: [
        { id: "source", label: "Choose source", onSelect() {} },
      ],
      mentionItems: [slidesAgent],
    });
    const editor = container.querySelector<HTMLElement>(".ProseMirror")!;
    await act(async () => editor.focus());

    await typeInto(editor, "Ping a @builder.io");
    await act(async () => new Promise((resolve) => setTimeout(resolve, 250)));
    await typeInto(editor, " email");

    expect(document.querySelector('[role="menu"]')).toBeNull();
    expect(
      document.querySelector('[data-agent-native-mention-popover="true"]'),
    ).toBeNull();
    expect(editor.textContent).toBe("Ping a @builder.io email");
    await pressEnter(editor);
    expect(onSubmit).toHaveBeenCalledOnce();
    expect(onSubmit.mock.calls[0]![0]).toBe("Ping a @builder.io email");
  });
  it("drops the default-search items a host hides and keeps the rest", async () => {
    const mailAgent = {
      ...slidesAgent,
      id: "agent:mail",
      label: "Mail",
      refId: "mail",
      refPath: "https://mail.example.test",
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            `${JSON.stringify({ items: [mailAgent, slidesAgent] })}\n`,
            {
              status: 200,
            },
          ),
      ),
    );
    await mount({
      initialText: "",
      mentionItems: [
        {
          id: "dispatch-app:mail",
          label: "Mail",
          source: "dispatch-app",
          refType: "app",
          refId: "mail",
          section: "Apps",
        },
      ],
      mentionPopoverOptions: {
        hostSectionsFirst: true,
        hideDefaultItem: (item) =>
          item.refType === "agent" && item.refId === "mail",
      },
    });
    const editor = container.querySelector<HTMLElement>(".ProseMirror");
    if (!editor) throw new Error("composer editor did not mount");
    await act(async () => editor.focus());
    await typeInto(editor, "@");

    await waitFor(() =>
      expect(
        [...document.querySelectorAll('[role="option"]')].map(
          (row) => row.textContent,
        ),
      ).toEqual(["Mail", "SlidesPresentations in this workspace"]),
    );
  });
  it("submits a typed @ that nothing matches on Enter", async () => {
    const { onSubmit } = await mount({
      initialText: "",
      includeDefaultMentionSearch: false,
      mentionItems: [slidesAgent],
    });
    const editor = container.querySelector<HTMLElement>(".ProseMirror")!;
    await act(async () => editor.focus());

    await typeInto(editor, "Reply @");
    expect(
      document.querySelector('[data-agent-native-mention-popover="true"]'),
    ).not.toBeNull();
    await typeInto(editor, "x");
    await pressEnter(editor);

    expect(onSubmit).toHaveBeenCalledOnce();
    expect(onSubmit.mock.calls[0]![0]).toBe("Reply @x");
  });
  it("keeps @ suggestions open for host mention items that arrive later", async () => {
    await mount({
      initialText: "",
      includeDefaultMentionSearch: false,
      mentionItems: [],
    });
    const editor = container.querySelector<HTMLElement>(".ProseMirror")!;
    await act(async () => editor.focus());

    await typeInto(editor, "Ask @Sli");
    await mount({
      initialText: "",
      includeDefaultMentionSearch: false,
      mentionItems: [slidesAgent],
    });

    expect(
      document.querySelector('[data-mention-index="0"]')?.textContent,
    ).toContain("Slides");
  });
  it.each([
    ["finds nothing", '{"items":[]}\n', 200, null],
    ["fails", "", 500, "open"],
  ] as const)(
    "ends a typed @ query only when the mention search %s",
    async (_case, body, status, popoverAfterSearch) => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => new Response(body, { status })),
      );
      const { onSubmit } = await mount({ initialText: "" });
      const editor = container.querySelector<HTMLElement>(".ProseMirror")!;
      await act(async () => editor.focus());

      await typeInto(editor, "Reply @x");
      await act(async () => new Promise((resolve) => setTimeout(resolve, 250)));

      // A failed search is unknown, not empty, so the popover stays open.
      expect(
        document.querySelector('[data-agent-native-mention-popover="true"]')
          ? "open"
          : null,
      ).toBe(popoverAfterSearch);
      await pressEnter(editor);
      expect(onSubmit).toHaveBeenCalledOnce();
      expect(onSubmit.mock.calls[0]![0]).toBe("Reply @x");
    },
  );
  it.each(["Enter", "Tab"])(
    "turns a typed @ query into a mention when %s picks it",
    async (key) => {
      const onReferencesChange = vi.fn();
      const { onSubmit } = await mount({
        initialText: "",
        contextMenuItems: [],
        includeDefaultMentionSearch: false,
        onReferencesChange,
        mentionItems: [slidesAgent],
      });
      const editor = container.querySelector<HTMLElement>(".ProseMirror")!;
      await act(async () => editor.focus());

      await typeInto(editor, "Ask @Sli");
      expect(document.querySelector('[role="menu"]')).toBeNull();
      expect(
        document.querySelector('[data-mention-index="0"]')?.textContent,
      ).toContain("Slides");
      await pressKey(editor, key);

      expect(editor.textContent).toContain("Ask ");
      expect(editor.textContent).toContain("Slides");
      expect(editor.textContent).not.toContain("@Sli");
      expect(onReferencesChange).toHaveBeenLastCalledWith([
        expect.objectContaining({ refType: "agent", refId: "slides" }),
      ]);
      expect(onSubmit).not.toHaveBeenCalled();
    },
  );
  it("keeps an exactly matching @name followed by Space as text", async () => {
    const onReferencesChange = vi.fn();
    const { onSubmit } = await mount({
      initialText: "",
      contextMenuItems: [],
      includeDefaultMentionSearch: false,
      onReferencesChange,
      mentionItems: [slidesAgent],
    });
    const editor = container.querySelector<HTMLElement>(".ProseMirror")!;
    await act(async () => editor.focus());

    await typeInto(editor, "Ask @Slides rock");

    expect(editor.textContent).toBe("Ask @Slides rock");
    expect(onReferencesChange).not.toHaveBeenCalledWith([
      expect.objectContaining({ refId: "slides" }),
    ]);
    await pressKey(editor, "Escape");
    await pressEnter(editor);
    expect(onSubmit.mock.calls[0]![0]).toBe("Ask @Slides rock");
  });
  it("suggests host context sources for a typed @ and attaches the one picked", async () => {
    const onSelect = vi.fn();
    const { onSubmit } = await mount({
      initialText: "",
      contextMenuItems: [
        {
          id: "design-context",
          label: "Design context",
          children: [{ id: "figma", label: "Figma", onSelect }],
        },
      ],
      includeDefaultMentionSearch: false,
      mentionItems: [slidesAgent],
    });
    const editor = container.querySelector<HTMLElement>(".ProseMirror")!;
    await act(async () => editor.focus());

    await typeInto(editor, "Use @fig");
    const popover = document.querySelector(
      '[data-agent-native-mention-popover="true"]',
    );
    expect(popover?.textContent).toContain("Design context");
    expect(popover?.textContent).toContain("Figma");
    expect(popover?.textContent).not.toContain("Slides");
    expect(document.activeElement).toBe(editor);
    await pressEnter(editor);

    expect(onSelect).toHaveBeenCalledOnce();
    expect(editor.textContent).toBe("Use ");
    expect(document.querySelector('[role="menu"]')).toBeNull();
    expect(onSubmit).not.toHaveBeenCalled();
  });
  it("opens a picked host picker as a dialog and attaches its choice", async () => {
    const onSelect = vi.fn();
    await mount({
      initialText: "",
      contextMenuItems: [
        {
          id: "documents",
          label: "Documents",
          children: [
            {
              id: "document",
              label: "Reference a document",
              picker: {
                searchPlaceholder: "Search documents",
                items: [{ id: "brief", title: "Project brief" }],
                onSelect,
              },
            },
            {
              id: "notes",
              label: "Document notes",
              onSelect() {},
              render: () => <div>Notes page</div>,
            },
          ],
        },
      ],
      includeDefaultMentionSearch: false,
    });
    const editor = container.querySelector<HTMLElement>(".ProseMirror")!;
    await act(async () => editor.focus());

    await typeInto(editor, "@doc");
    const rows = Array.from(
      document.querySelectorAll("[data-mention-index]"),
      (row) => row.textContent,
    );
    // Custom pages render only inside the + menu.
    expect(rows).toEqual(["Reference a document"]);
    await pressEnter(editor);

    const dialog = document.querySelector('[role="dialog"]')!;
    expect(dialog.textContent).toContain("Reference a document");
    expect(editor.textContent).toBe("");
    const option = getByRole(dialog as HTMLElement, "radio", {
      name: "Project brief",
    });
    await act(async () => {
      option.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ id: "brief" }),
      expect.anything(),
    );
  });
  it("dismisses @ suggestions with one Escape and keeps typing as text", async () => {
    const { onSubmit } = await mount({
      initialText: "",
      contextMenuItems: [
        { id: "source", label: "Choose source", onSelect() {} },
      ],
      includeDefaultMentionSearch: false,
      mentionItems: [slidesAgent],
    });
    const editor = container.querySelector<HTMLElement>(".ProseMirror")!;
    await act(async () => editor.focus());

    await typeInto(editor, "Ask @Sli");
    await act(async () => {
      editor.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    expect(
      document.querySelector('[data-agent-native-mention-popover="true"]'),
    ).toBeNull();
    await typeInto(editor, "des rock");

    expect(
      document.querySelector('[data-agent-native-mention-popover="true"]'),
    ).toBeNull();
    expect(editor.textContent).toBe("Ask @Slides rock");
    await pressEnter(editor);
    expect(onSubmit.mock.calls[0]![0]).toBe("Ask @Slides rock");
  });
  it("keeps every key typed while a slow mention search is pending", async () => {
    const pending: Array<() => void> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>((resolve) =>
            pending.push(() =>
              resolve(new Response('{"items":[]}\n', { status: 200 })),
            ),
          ),
      ),
    );
    const { onSubmit } = await mount({ initialText: "" });
    const editor = container.querySelector<HTMLElement>(".ProseMirror")!;
    await act(async () => editor.focus());

    await typeInto(editor, "Ping a @builder.io email");
    await act(async () => new Promise((resolve) => setTimeout(resolve, 250)));
    expect(editor.textContent).toBe("Ping a @builder.io email");
    expect(document.activeElement).toBe(editor);

    await act(async () => {
      pending.splice(0).forEach((release) => release());
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(
      document.querySelector('[data-agent-native-mention-popover="true"]'),
    ).toBeNull();
    await pressEnter(editor);
    expect(onSubmit.mock.calls[0]![0]).toBe("Ping a @builder.io email");
  });
  it("sends a typed @ on Enter while its search is pending, ignoring a late match", async () => {
    const pending: Array<() => void> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>((resolve) =>
            pending.push(() =>
              resolve(
                new Response(
                  JSON.stringify({
                    items: [{ ...slidesAgent, label: "Alice" }],
                  }) + "\n",
                  { status: 200 },
                ),
              ),
            ),
          ),
      ),
    );
    const onReferencesChange = vi.fn();
    const { onSubmit } = await mount({ initialText: "", onReferencesChange });
    const editor = container.querySelector<HTMLElement>(".ProseMirror")!;
    await act(async () => editor.focus());

    await typeInto(editor, "Ask @Ali");
    await pressEnter(editor);
    expect(onSubmit).toHaveBeenCalledOnce();
    expect(onSubmit.mock.calls[0]![0]).toBe("Ask @Ali");

    await act(async () => {
      pending.splice(0).forEach((release) => release());
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(onSubmit).toHaveBeenCalledOnce();
    expect(onReferencesChange).not.toHaveBeenCalledWith([
      expect.objectContaining({ refId: "slides" }),
    ]);
  });
  it("opens the shared Add menu from + without inserting a mention", async () => {
    const onSelect = vi.fn();
    await mount({
      initialText: "",
      contextMenuItems: [{ id: "source", label: "Choose source", onSelect }],
    });
    const editor = container.querySelector<HTMLElement>(".ProseMirror")!;
    const plusButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Add context"]',
    )!;
    await act(async () =>
      plusButton.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "ArrowDown",
          bubbles: true,
          cancelable: true,
        }),
      ),
    );

    const plusMenu = document.querySelector<HTMLElement>('[role="menu"]');
    expect(plusMenu?.textContent).toContain("Files and images");
    expect(plusMenu?.textContent).toContain("Add context");
    expect(plusMenu?.textContent).toContain("Choose source");
    const sourceAction = Array.from(
      document.querySelectorAll<HTMLElement>('[role^="menuitem"]'),
    ).find((item) => item.textContent === "Choose source")!;
    await act(async () => sourceAction.click());
    expect(onSelect).toHaveBeenCalledOnce();
    expect(editor.textContent).toBe("");
  });
  it("opens the integration submenu from + without changing the draft", async () => {
    const onSelect = vi.fn();
    await mount({
      initialText: "Keep my draft ",
      contextMenuItems: [
        {
          id: "integrations",
          label: "Integrations",
          picker: {
            searchPlaceholder: "Search integrations",
            items: [{ id: "github", title: "GitHub" }],
            onSelect,
          },
        },
      ],
    });
    const editor = container.querySelector<HTMLElement>(".ProseMirror")!;
    const button = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Add context"]',
    )!;
    await act(async () => {
      button.focus();
      button.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "ArrowDown",
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    const integrations = Array.from(
      document.querySelectorAll<HTMLElement>('[role^="menuitem"]'),
    ).find((item) => item.textContent === "Integrations")!;
    expect(integrations.textContent).toBe("Integrations");
    await act(async () => {
      integrations.focus();
      integrations.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "ArrowRight",
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    const github = document.querySelector<HTMLElement>(
      '[role="menuitemcheckbox"]',
    )!;
    expect(github.textContent).toBe("GitHub");
    await act(async () => github.click());
    expect(onSelect).toHaveBeenCalledOnce();
    expect(editor.textContent).toBe("Keep my draft ");
    expect(document.querySelector('[role="menu"]')).toBeNull();
  });
  it("adds discovered references from + and restores draft focus without submitting", async () => {
    const onReferencesChange = vi.fn();
    const { onSubmit } = await mount({
      initialText: "My draft ",
      contextMenuItems: [],
      includeDefaultMentionSearch: false,
      onReferencesChange,
      mentionItems: [
        {
          id: "agent:slides",
          label: "Slides",
          description: "Presentations in this workspace",
          section: "Connected Agents",
          source: "agent",
          refType: "agent",
          refId: "slides",
          refPath: "https://slides.example.test",
        },
      ],
    });
    const editor = container.querySelector<HTMLElement>(".ProseMirror")!;
    const target = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Add context"]',
    )!;
    await act(async () => {
      target.focus();
      target.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "ArrowDown",
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    const search = Array.from(
      document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ).find((item) => item.textContent === "Search workspace…")!;
    expect(search).toBeDefined();
    await act(async () => {
      search.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    const row = Array.from(
      document.querySelectorAll<HTMLElement>('[role="option"]'),
    ).find((item) => item.textContent === "Slides")!;
    expect(row).toBeDefined();
    await act(async () => row.click());
    await act(async () => {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });
    expect(editor.textContent).toContain("My draft");
    expect(editor.textContent).toContain("Slides");
    expect(editor.textContent).not.toContain("@");
    expect(onReferencesChange).toHaveBeenLastCalledWith([
      expect.objectContaining({
        refType: "agent",
        refId: "slides",
        path: "https://slides.example.test",
      }),
    ]);
    expect(document.activeElement).toBe(editor);
    expect(onSubmit).not.toHaveBeenCalled();
  });
  it("keeps regular @ references when the shared Add menu is explicitly hidden", async () => {
    await mount({
      plusMenuMode: "hidden",
      initialText: "",
      mentionItems: [
        {
          id: "brief",
          label: "Project brief",
          source: "resource:workspace",
          refType: "file",
          refPath: "brief.md",
        },
      ],
      includeDefaultMentionSearch: false,
    });
    const editor = container.querySelector<HTMLElement>(".ProseMirror")!;

    editor.focus();
    await typeInto(editor, "@");

    expect(document.querySelector('[role="menu"]')).toBeNull();
    expect(
      document.querySelector('[data-mention-index="0"]')?.textContent,
    ).toContain("Project brief");
  });
  it.each(["@", "/", "full", "terminal"] as const)(
    "keeps the %s panel anchored to its own composer during host resize and scroll",
    async (trigger) => {
      const observations: {
        target: Element;
        resize: () => void;
        disconnect: () => void;
      }[] = [];
      vi.stubGlobal(
        "ResizeObserver",
        class {
          constructor(private resize: () => void) {}
          observe(target: Element) {
            observations.push({
              target,
              resize: this.resize,
              disconnect: this.disconnect,
            });
          }
          unobserve() {}
          disconnect = vi.fn();
        },
      );
      const plusMenu = trigger === "full" || trigger === "terminal";
      await mount({
        initialText: "",
        includeDefaultMentionSearch: false,
        plusMenuMode: plusMenu ? trigger : "hidden",
        terminalModeControl: { enabled: false, onChange: vi.fn() },
      });
      const editor = container.querySelector<HTMLElement>(".ProseMirror")!;
      const frame = editor.closest<HTMLElement>(
        '[data-agent-composer-slot="root"]',
      )!;
      let bounds = { x: 100, y: 300, width: 700, height: 150 };
      vi.spyOn(frame, "getBoundingClientRect").mockImplementation(() =>
        DOMRect.fromRect(bounds),
      );
      if (plusMenu) {
        const button = container.querySelector<HTMLButtonElement>(
          'button[aria-label="Add context"]',
        )!;
        vi.spyOn(button, "getBoundingClientRect").mockImplementation(() =>
          DOMRect.fromRect({
            x: bounds.x + 16,
            y: bounds.y + bounds.height - 40,
            width: 28,
            height: 28,
          }),
        );
      }
      // A wider ancestor must not override the narrower composer that owns the panel.
      container.dataset.agentComposerSlot = "root";
      vi.spyOn(container, "getBoundingClientRect").mockReturnValue(
        DOMRect.fromRect({ width: 1000 }),
      );
      await act(async () => {
        if (plusMenu) {
          container
            .querySelector<HTMLButtonElement>(
              'button[aria-label="Add context"]',
            )!
            .dispatchEvent(
              new KeyboardEvent("keydown", {
                key: "ArrowDown",
                bubbles: true,
                cancelable: true,
              }),
            );
        }
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      if (!plusMenu) {
        editor.focus();
        await typeInto(editor, trigger);
      }
      const panel = document.querySelector<HTMLElement>(
        '[data-agent-native-composer-popover="true"]',
      )!;
      expect(panel).not.toBeNull();
      // oracle-change: Base UI applies width through the popup token and sizes context menus independently of editor width.
      expect(panel.classList.contains("w-64")).toBe(plusMenu);
      expect(panel.style.width).toBe("");
      expect(panel.style.getPropertyValue("--popover-width")).toBe(
        plusMenu ? "" : "700px",
      );
      const observation = observations.find(({ target }) => target === frame)!;
      expect(observation).toBeDefined();
      for (const width of [324, 280, 700]) {
        bounds = { ...bounds, width };
        await act(async () => observation.resize());
        expect(panel.style.width).toBe("");
        expect(panel.classList.contains("w-64")).toBe(plusMenu);
        expect(panel.style.getPropertyValue("--popover-width")).toBe(
          plusMenu ? "" : `${width}px`,
        );
        if (!plusMenu) {
          await act(
            async () => new Promise((resolve) => setTimeout(resolve, 0)),
          );
          expect(popperPosition(panel)?.x).toBe(100);
        }
      }
      bounds = { ...bounds, y: window.innerHeight + 500 };
      await act(async () => observation.resize());
      if (plusMenu) expect(panel.style.maxHeight).toBe("480px");
      bounds = { ...bounds, x: 120, y: 160 };
      await act(async () => window.dispatchEvent(new Event("scroll")));
      if (!plusMenu) {
        await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
        // oxlint-disable-next-line vitest/no-conditional-expect -- it.each shares this flow; only the @ and / panels use the popper
        expect(popperPosition(panel)).toEqual({ x: 120, y: 160 + 150 + 8 });
        // oxlint-disable-next-line vitest/no-conditional-expect -- only mentions and slash commands track the floating popover height.
        expect(panel.style.maxHeight).toContain("--available-height");
      } else {
        expect(panel.style.maxHeight).toBe("446px");
      }
      await act(async () =>
        editor.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "Escape",
            bubbles: true,
            cancelable: true,
          }),
        ),
      );
      expect(
        document.querySelector('[data-agent-native-composer-popover="true"]'),
      ).toBeNull();
      expect(observation.disconnect).toHaveBeenCalled();
      vi.restoreAllMocks();
    },
  );
  it("requests storage setup only after choosing Files and images", async () => {
    const onAttachmentRequest = vi.fn();
    await mount({
      attachmentsEnabled: false,
      plusMenuMode: "full",
      onAttachmentRequest,
    });
    expect(onAttachmentRequest).not.toHaveBeenCalled();

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(
          'button[data-agent-composer-slot="plus-button"]',
        )!
        .dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "ArrowDown",
            bubbles: true,
            cancelable: true,
          }),
        );
    });
    const uploadFile = Array.from(
      document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ).find((button) => button.textContent?.includes("Files and images"));
    expect(uploadFile).toBeDefined();
    await act(async () => uploadFile!.click());
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));

    expect(onAttachmentRequest).toHaveBeenCalledOnce();
  });

  it("requests storage setup from the upload-only button", async () => {
    const onAttachmentRequest = vi.fn();
    await mount({
      attachmentsEnabled: false,
      onAttachmentRequest,
      plusMenuMode: "upload-only",
    });

    expect(onAttachmentRequest).not.toHaveBeenCalled();
    const trigger = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Add context"]',
    )!;
    await act(async () =>
      trigger.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
      ),
    );
    const uploadFile = document.querySelector<HTMLElement>('[role="menuitem"]');
    expect(uploadFile).toBeDefined();
    expect(uploadFile?.textContent).toContain("Files and images");
    await act(async () => uploadFile!.click());
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(onAttachmentRequest).toHaveBeenCalledOnce();
  });
  it("shows localized source errors in the reference picker", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              error: {
                code: "mention_source_unavailable",
                message: "Impossible de charger les références.",
                source: "dashboards",
              },
            }),
            { status: 503 },
          ),
      ),
    );
    await mount({
      contextMenuItems: [
        {
          id: "dashboards",
          label: "Reference a dashboard…",
          section: "context",
          referenceType: "dashboard",
          referencePicker: { source: "dashboards", referenceType: "dashboard" },
        },
      ],
    });
    await act(async () => {
      container
        .querySelector<HTMLElement>('button[aria-label="Add context"]')!
        .dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
        );
    });
    await act(async () => {
      Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]'))
        .find((item) => item.textContent === "Reference a dashboard…")!
        .click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(document.body.textContent).toContain(
      "Impossible de charger les références.",
    );
  });
  it("opens scoped native references in one dialog and excludes them from workspace search", async () => {
    const fetch = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            items: [
              {
                id: "dashboard:one",
                label: "Revenue overview",
                source: "dashboards",
                refType: "dashboard",
                refId: "one",
                section: "Dashboards",
              },
              {
                id: "file:brief",
                label: "Launch brief",
                source: "resource:personal",
                refType: "file",
                refPath: "brief.md",
                section: "Files",
              },
            ],
          }),
        ),
    );
    vi.stubGlobal("fetch", fetch);
    const { composerRef, onSubmit } = await mount({
      contextMenuItems: [
        {
          id: "dashboards",
          label: "Reference a dashboard…",
          section: "context",
          referenceType: "dashboard",
          referencePicker: { source: "dashboards", referenceType: "dashboard" },
        },
      ],
    });
    const open = async () => {
      await act(async () => {
        container
          .querySelector<HTMLElement>('button[aria-label="Add context"]')!
          .dispatchEvent(
            new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
          );
      });
    };
    await open();
    expect(fetch).not.toHaveBeenCalled();
    expect(
      document.querySelector('[role="menu"] .skeleton-shimmer'),
    ).toBeNull();
    const choose = async (name: string) => {
      await act(async () => {
        Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]'))
          .find((item) => item.textContent === name)!
          .click();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    };
    await choose("Reference a dashboard…");
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("source=dashboards"),
      { signal: expect.any(AbortSignal) },
    );
    expect(
      document
        .querySelector('[role="dialog"]')
        ?.getAttribute("aria-labelledby"),
    ).toBeTruthy();
    expect(document.activeElement?.getAttribute("role")).toBe("combobox");
    expect(
      Array.from(document.querySelectorAll('[role="option"]')).map(
        (item) => item.textContent,
      ),
    ).toEqual(["Revenue overview"]);
    await act(async () =>
      document.querySelector<HTMLElement>('[role="option"]')!.click(),
    );
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(
      container.querySelector(".ProseMirror"),
    );
    await open();
    await choose("Search workspace…");
    expect(
      Array.from(document.querySelectorAll('[role="option"]')).map(
        (item) => item.textContent,
      ),
    ).toEqual(["Launch brief"]);
    await act(async () =>
      document.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true,
          cancelable: true,
        }),
      ),
    );
    await act(async () => composerRef.current!.submit());
    expect(onSubmit.mock.calls[0][2]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ refType: "dashboard", refId: "one" }),
      ]),
    );
    expect(onSubmit.mock.calls[0][3].references).toEqual(
      onSubmit.mock.calls[0][2],
    );
  });

  it.each([
    ["source", { source: "reports", referenceType: "dashboard" }],
    ["reference type", { source: "dashboards", referenceType: "report" }],
  ])(
    "reloads an open scoped picker when its %s changes",
    async (_changedField, nextFilter) => {
      const oldItem = {
        id: "old",
        label: "Old result",
        source: "dashboards",
        refType: "dashboard",
        refId: "old",
      };
      const newItem = {
        id: "new",
        label: "New result",
        source: nextFilter.source,
        refType: nextFilter.referenceType,
        refId: "new",
      };
      let finish: (response: Response) => void = () => {
        throw new Error("No second search started");
      };
      const fetch = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ items: [oldItem] })),
        )
        .mockImplementationOnce(
          () => new Promise<Response>((resolve) => (finish = resolve)),
        );
      vi.stubGlobal("fetch", fetch);
      const composerRef = React.createRef<TiptapComposerHandle>();
      const onSubmit = vi.fn();
      const render = async (filter: typeof nextFilter) => {
        await act(async () =>
          root.render(
            <PromptComposer
              composerRef={composerRef}
              onSubmit={onSubmit}
              contextMenuItems={[
                {
                  id: "scoped",
                  label: "Choose reference",
                  section: "context",
                  referencePicker: filter,
                },
              ]}
              showModelSelector={false}
              modelStatusChecksEnabled={false}
              includeDefaultSlashSkills={false}
              voiceEnabled={false}
            />,
          ),
        );
      };
      const options = () =>
        Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'));

      await render({ source: "dashboards", referenceType: "dashboard" });
      await act(async () => {
        const trigger = container.querySelector<HTMLElement>(
          'button[aria-label="Add context"]',
        );
        if (!trigger) throw new Error("Missing context trigger");
        trigger.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
        );
      });
      await act(async () => {
        const action = Array.from(
          document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
        ).find((item) => item.textContent === "Choose reference");
        if (!action) throw new Error("Missing scoped reference action");
        action.click();
      });
      await waitFor(() =>
        expect(options().map((item) => item.textContent)).toEqual([
          "Old result",
        ]),
      );

      await render(nextFilter);
      expect(options()).toHaveLength(0);
      expect(document.querySelector('[role="dialog"]')).not.toBeNull();
      expect(fetch).toHaveBeenCalledTimes(2);
      expect(fetch.mock.calls[0][1].signal.aborted).toBe(true);
      expect(fetch.mock.calls[1][0]).toContain(`source=${nextFilter.source}`);
      await act(async () =>
        finish(new Response(JSON.stringify({ items: [oldItem, newItem] }))),
      );
      expect(options().map((item) => item.textContent)).toEqual(["New result"]);
      await act(async () => options()[0].click());
      expect(document.querySelector('[role="dialog"]')).toBeNull();
      const composer = composerRef.current;
      if (!composer) throw new Error("Missing composer handle");
      await act(async () => composer.submit());
      expect(onSubmit.mock.calls[0][2]).toEqual([
        expect.objectContaining({
          refType: nextFilter.referenceType,
          refId: "new",
        }),
      ]);
    },
  );

  it("selects sequential workspace results after the composer re-renders", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              items: [
                {
                  id: "agent:slides",
                  label: "Slides",
                  source: "agent",
                  refType: "agent",
                  refId: "slides",
                },
                {
                  id: "agent:plans",
                  label: "Plans",
                  source: "agent",
                  refType: "agent",
                  refId: "plans",
                },
              ],
            }),
          ),
      ),
    );
    const composerRef = React.createRef<TiptapComposerHandle>();
    const onSubmit = vi.fn();
    const render = async () => {
      await act(async () =>
        root.render(
          <PromptComposer
            composerRef={composerRef}
            onSubmit={onSubmit}
            contextMenuItems={[]}
            showModelSelector={false}
            modelStatusChecksEnabled={false}
            includeDefaultSlashSkills={false}
            voiceEnabled={false}
          />,
        ),
      );
    };
    const open = async (label: string) => {
      await act(async () => {
        const trigger = container.querySelector<HTMLElement>(
          'button[aria-label="Add context"]',
        );
        if (!trigger) throw new Error("Missing context trigger");
        trigger.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
        );
      });
      await act(async () => {
        const action = Array.from(
          document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
        ).find((item) => item.textContent === "Search workspace…");
        if (!action) throw new Error("Missing workspace search");
        action.click();
      });
      await waitFor(() =>
        expect(
          Array.from(
            document.querySelectorAll<HTMLElement>('[role="option"]'),
          ).some((item) => item.textContent === label),
        ).toBe(true),
      );
    };
    const select = async (label: string) => {
      const option = Array.from(
        document.querySelectorAll<HTMLElement>('[role="option"]'),
      ).find((item) => item.textContent === label);
      expect(option).toBeDefined();
      if (!option) throw new Error(`Missing workspace result: ${label}`);
      await act(async () => option.click());
      expect(document.querySelector('[role="dialog"]')).toBeNull();
    };

    await render();
    await open("Slides");
    await select("Slides");
    await open("Plans");
    await render();
    await select("Plans");
    const composer = composerRef.current;
    if (!composer) throw new Error("Missing composer handle");
    await act(async () => composer.submit());
    expect(onSubmit.mock.calls[0][2]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ refType: "agent", refId: "slides" }),
        expect.objectContaining({ refType: "agent", refId: "plans" }),
      ]),
    );
  });

  it("aborts a workspace picker on identity change before stale results can be selected", async () => {
    let scopeKey = "org:one";
    let finish: (response: Response) => void = () => {
      throw new Error("No search started");
    };
    const fetch = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          finish = resolve;
        }),
    );
    vi.stubGlobal("fetch", fetch);
    const onReferencesChange = vi.fn();
    const render = async () => {
      await act(async () =>
        root.render(
          <ComposerRuntimeAdaptersProvider
            adapters={{
              resources: { useWorkspaceMenu: () => ({ scopeKey, items: [] }) },
            }}
          >
            <PromptComposer
              onSubmit={vi.fn()}
              onReferencesChange={onReferencesChange}
              showModelSelector={false}
              modelStatusChecksEnabled={false}
              includeDefaultSlashSkills={false}
              voiceEnabled={false}
            />
          </ComposerRuntimeAdaptersProvider>,
        ),
      );
    };
    await render();
    onReferencesChange.mockClear();
    const open = async () => {
      await act(async () => {
        const trigger = container.querySelector<HTMLElement>(
          'button[aria-label="Add context"]',
        );
        if (!trigger) throw new Error("Missing context trigger");
        trigger.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
        );
      });
      await act(async () => {
        const action = Array.from(
          document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
        ).find((item) => item.textContent === "Search workspace…");
        if (!action) throw new Error("Missing workspace search");
        action.click();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    };
    await open();
    const signal = fetch.mock.calls[0][1].signal;
    expect(signal.aborted).toBe(false);
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    scopeKey = "org:two";
    await render();
    expect(signal.aborted).toBe(true);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    await act(async () =>
      finish(
        new Response(
          JSON.stringify({
            items: [
              { id: "stale", label: "Private old reference", refType: "file" },
            ],
          }),
        ),
      ),
    );
    expect(document.body.textContent).not.toContain("Private old reference");
    expect(onReferencesChange).not.toHaveBeenCalled();
  });

  async function mount(props: Partial<PromptComposerProps> = {}) {
    const composerRef = React.createRef<TiptapComposerHandle>();
    const onSubmit = vi.fn();
    await act(async () => {
      root.render(
        <PromptComposer
          composerRef={composerRef}
          onSubmit={onSubmit}
          initialText="Keep the editable draft"
          initialTextKey="quick-start"
          showModelSelector={false}
          modelStatusChecksEnabled={false}
          includeDefaultSlashSkills={false}
          voiceEnabled={false}
          {...props}
        />,
      );
    });
    return { composerRef, onSubmit };
  }

  async function attachFile(name = "reference.pdf") {
    const file = new File([`example ${name}`], name, {
      type: "application/pdf",
    });
    const input =
      container.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, "files", {
      configurable: true,
      value: [file],
    });
    await act(async () =>
      input.dispatchEvent(new Event("change", { bubbles: true })),
    );
    return file;
  }

  it("reads composer metrics from AgentKit tokens with standalone fallbacks", async () => {
    await mount();

    const editor = container.querySelector<HTMLElement>(
      '[data-agent-composer-slot="editor-input"]',
    )!;
    const send = container.querySelector<HTMLButtonElement>(
      '[data-agent-composer-slot="send-button"]',
    )!;
    expect(editor.className).toContain(
      "text-[length:var(--agentkit-composer-font-size,0.875rem)]",
    );
    expect(editor.className).toContain(
      "min-h-[var(--agentkit-composer-editor-min-height,3.25rem)]",
    );
    expect(editor.className).toContain(
      "max-h-[var(--agentkit-composer-editor-max-height,10rem)]",
    );
    expect(send.style.inlineSize).toBe(
      "var(--agentkit-composer-primary-control-size, 1.75rem)",
    );
    expect(send.style.blockSize).toBe(
      "var(--agentkit-composer-primary-control-size, 1.75rem)",
    );
  });

  it("bounds the attachment strip and keeps overflow scrollable", async () => {
    await mount();
    const input =
      container.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, "files", {
      configurable: true,
      value: Array.from(
        { length: 10 },
        (_, index) => new File(["reference"], `reference-${index}.pdf`),
      ),
    });

    await act(async () =>
      input.dispatchEvent(new Event("change", { bubbles: true })),
    );

    const strip = container.querySelector(".agent-composer-attachment-strip");
    expect(strip?.className).toContain("max-h-24");
    expect(strip?.className).toContain("overflow-y-auto");
  });

  it.each([
    ["reference.pdf", "application/pdf"],
    ["reference.png", "image/png"],
    ["reference.txt", "text/plain"],
  ])(
    "keeps two different uploads named %s independently removable",
    async (name, type) => {
      let files: PromptComposerFile[] = [];
      const { composerRef } = await mount({
        onAttachmentsChange: (next) => {
          files = next;
        },
      });
      const first = new File(["first"], name, { type });
      const second = new File(["second"], name, { type });
      await act(async () => {
        await composerRef.current!.addAttachment(first);
        await composerRef.current!.addAttachment(second);
      });
      expect(files).toEqual([first, second]);
      const remove = container.querySelectorAll<HTMLElement>(
        `[aria-label="Remove ${name}"]`,
      );
      expect(remove).toHaveLength(2);
      if (type === "image/png") {
        const preview = container.querySelector<HTMLButtonElement>(
          `button[aria-label="Preview ${name}"]`,
        );
        expect(remove[0]).toBeInstanceOf(HTMLButtonElement);
        expect(remove[0].parentElement).toBe(preview?.parentElement);
      }
      await act(async () => remove[0].click());
      expect(files).toEqual([second]);
      if (type === "image/png") {
        expect(document.querySelector('[role="dialog"]')).toBeNull();
      }
    },
  );

  it.each(["@", "/"])(
    "closes an open %s panel when the editor is disabled",
    async (key) => {
      const props = {
        initialText: "",
        includeDefaultMentionSearch: false,
        plusMenuMode: "hidden" as const,
      };
      await mount(props);
      const editor = container.querySelector<HTMLElement>(".ProseMirror")!;
      editor.focus();
      await typeInto(editor, key);
      expect(
        document.querySelector('[data-agent-native-composer-popover="true"]'),
      ).not.toBeNull();
      await mount({ ...props, disabled: true });
      expect(
        document.querySelector('[data-agent-native-composer-popover="true"]'),
      ).toBeNull();
    },
  );

  it("reclamps mention panels when only the viewport width changes", async () => {
    const previousWidth = window.innerWidth;
    await mount({
      initialText: "",
      includeDefaultMentionSearch: false,
      plusMenuMode: "hidden",
    });
    const editor = container.querySelector<HTMLElement>(".ProseMirror")!;
    const frame = editor.closest<HTMLElement>(
      '[data-agent-composer-slot="root"]',
    )!;
    const measure = vi
      .spyOn(frame, "getBoundingClientRect")
      .mockReturnValue(
        DOMRect.fromRect({ x: 100, y: 300, width: 700, height: 150 }),
      );
    try {
      editor.focus();
      await typeInto(editor, "@");
      const panel = document.querySelector<HTMLElement>(
        '[data-agent-native-composer-popover="true"]',
      )!;
      await act(async () => {
        window.innerWidth = 324;
        window.dispatchEvent(new Event("resize"));
      });
      expect(panel.style.getPropertyValue("--popover-width")).toBe("292px");
    } finally {
      window.innerWidth = previousWidth;
      measure.mockRestore();
    }
  });

  it("keeps a cancelled submit preparation silent and retains the draft", async () => {
    const onBeforeSubmit = vi.fn().mockResolvedValue(false);
    const { composerRef, onSubmit } = await mount({ onBeforeSubmit });
    const composer = composerRef.current;
    if (!composer) throw new Error("Composer did not mount");
    await act(async () =>
      expect(await composer.submitWithText("Ready")).toBe(false),
    );
    expect(onBeforeSubmit).toHaveBeenCalledOnce();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(container.querySelector(".ProseMirror")?.textContent).toBe(
      "Keep the editable draft",
    );
    expect(
      container.querySelector('[data-notice="context-submission"]'),
    ).toBeNull();
  });

  it.each(["unknown", "unavailable"] as const)(
    "reports an %s send probe even when rendered readiness remains configured",
    async (state) => {
      const fetchReadiness = vi
        .fn()
        .mockResolvedValueOnce(state)
        .mockResolvedValue("configured");
      const onSubmit = vi.fn();
      await act(async () =>
        root.render(
          <ComposerRuntimeAdaptersProvider
            adapters={{
              models: {
                useAgentEngineConfigured: () => ({
                  state: "configured",
                  missing: false,
                }),
                fetchAgentEngineConfiguredState: fetchReadiness,
              },
            }}
          >
            <PromptComposer
              onSubmit={onSubmit}
              initialText="Keep this question"
              initialTextKey="failed-readiness"
              autoFocus={false}
              showModelSelector={false}
              requireAgentEngine
              includeDefaultSlashSkills={false}
              includeDefaultMentionSearch={false}
              voiceEnabled={false}
            />
          </ComposerRuntimeAdaptersProvider>,
        ),
      );
      const editor = container.querySelector<HTMLElement>(
        '[contenteditable="true"]',
      );
      if (!editor) throw new Error("Composer editor did not mount");
      const pressEnter = async () => {
        await act(async () => {
          editor.dispatchEvent(
            new KeyboardEvent("keydown", {
              key: "Enter",
              bubbles: true,
              cancelable: true,
            }),
          );
          await new Promise((resolve) => setTimeout(resolve, 0));
        });
      };
      await pressEnter();
      expect(
        container.querySelector(
          '[data-notice="provider-status-unavailable"][role="alert"]',
        )?.textContent,
      ).toContain("agentChat.setup.providerStatusUnavailable");
      expect(
        container.querySelectorAll("[data-agent-composer-notice]"),
      ).toHaveLength(1);
      expect(editor.textContent).toBe("Keep this question");
      expect(editor.getAttribute("contenteditable")).toBe("true");
      expect(onSubmit).not.toHaveBeenCalled();
      await pressEnter();
      expect(onSubmit).toHaveBeenCalledOnce();
      expect(onSubmit.mock.calls[0]?.[0]).toBe("Keep this question");
      expect(editor.textContent).toBe("");
      expect(
        container.querySelector("[data-agent-composer-notice]"),
      ).toBeNull();
    },
  );

  it("reports a rejected submit preparation and retains the draft for retry", async () => {
    const onBeforeSubmit = vi
      .fn()
      .mockRejectedValueOnce(new Error("Preparation failed"))
      .mockResolvedValueOnce(true);
    const { composerRef, onSubmit } = await mount({ onBeforeSubmit });
    await act(async () =>
      expect(await composerRef.current!.submitWithText("Ready")).toBe(false),
    );
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      "Preparation failed",
    );
    expect(container.querySelector(".ProseMirror")?.textContent).toBe(
      "Keep the editable draft",
    );
    expect(onSubmit).not.toHaveBeenCalled();
    await act(async () =>
      expect(await composerRef.current!.submitWithText("Ready")).toBe(true),
    );
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it.each([
    {
      name: "its own setup card",
      configured: false,
      props: {},
      chip: false,
    },
    {
      name: "a host setup card",
      configured: false,
      props: { showMissingApiKeySetup: false, setupCardVisible: true },
      chip: false,
    },
    {
      name: "no setup card on screen",
      configured: false,
      props: { showMissingApiKeySetup: false },
      chip: true,
    },
    {
      name: "an empty host model list with no loading signal",
      configured: false,
      props: { showMissingApiKeySetup: false, availableModels: [] },
      chip: true,
    },
    {
      name: "a connected provider",
      configured: true,
      props: {},
      chip: true,
    },
  ])(
    "shows the model control beside $name: $chip",
    async ({ configured, props, chip }) => {
      await act(async () => {
        root.render(
          <ComposerRuntimeAdaptersProvider
            adapters={{
              models: {
                useAgentEngineConfigured: () => ({
                  state: configured ? "configured" : "missing",
                  missing: !configured,
                }),
                fetchAgentEngineConfiguredState: async () =>
                  configured ? "configured" : "missing",
                BuilderSetupCard: () => <div data-testid="provider-setup" />,
              },
            }}
          >
            <PromptComposer
              onSubmit={vi.fn()}
              requireAgentEngine
              modelStatusChecksEnabled
              availableModels={[
                {
                  engine: "openai",
                  label: "OpenAI",
                  models: ["gpt-5.6-luna"],
                  configured,
                },
              ]}
              selectedModel="gpt-5.6-luna"
              selectedEngine="openai"
              onModelChange={vi.fn()}
              onConnectProvider={vi.fn()}
              includeDefaultSlashSkills={false}
              voiceEnabled={false}
              {...props}
            />
          </ComposerRuntimeAdaptersProvider>,
        );
      });

      const modelButton = container.querySelector(
        '[data-agent-composer-slot="model-button"]',
      );
      expect(Boolean(modelButton)).toBe(chip);
      if (chip && !configured) {
        expect(modelButton?.textContent).toContain("Connect agent");
      }
    },
  );

  it.each(["host", "provider"] as const)(
    "%s submission gating prevents sends until ready",
    async (gate) => {
      const composerRef = React.createRef<TiptapComposerHandle>();
      const onSubmit = vi.fn();
      const onSelect = vi.fn();
      const onRemove = vi.fn();
      const onRetry = vi.fn();
      const onDisabledClick = vi.fn();
      const onAttachmentRequest = vi.fn();
      let blocked = true;
      let files: PromptComposerFile[] = [];
      const render = async () => {
        await act(async () => {
          root.render(
            <ComposerRuntimeAdaptersProvider
              adapters={{
                models: {
                  useAgentEngineConfigured: () => ({
                    state:
                      gate === "provider" && blocked ? "missing" : "configured",
                    missing: gate === "provider" && blocked,
                  }),
                  fetchAgentEngineConfiguredState: async () =>
                    gate === "provider" && blocked ? "missing" : "configured",
                  BuilderSetupCard: () => <div data-testid="provider-setup" />,
                },
              }}
            >
              <PromptComposer
                composerRef={composerRef}
                onSubmit={onSubmit}
                submissionDisabled={gate === "host" && blocked}
                onDisabledClick={onDisabledClick}
                placeholder="Prepare your prompt"
                showModelSelector={false}
                modelStatusChecksEnabled={gate === "provider"}
                requireAgentEngine={gate === "provider"}
                attachmentsEnabled={!(gate === "provider" && blocked)}
                onAttachmentRequest={onAttachmentRequest}
                includeDefaultSlashSkills={false}
                voiceEnabled={false}
                onAttachmentsChange={(next) => {
                  files = next;
                }}
                contextMenuItems={[
                  { id: "brief", label: "Choose brief", onSelect },
                ]}
                contextItems={[
                  {
                    key: "brief",
                    title: "Brief",
                    context: "Snapshot",
                    status: "error",
                    blocksSubmission: false,
                  },
                ]}
                onRemoveContextItem={onRemove}
                onRetryContextItem={onRetry}
              />
            </ComposerRuntimeAdaptersProvider>,
          );
        });
      };
      await render();
      if (gate === "provider") {
        expect(
          container.querySelector('[data-testid="provider-setup"]'),
        ).not.toBeNull();
        // Nothing can be typed until AI is connected.
        expect(
          container.querySelector('[contenteditable="false"]'),
        ).not.toBeNull();
        const uploadTrigger = container.querySelector<HTMLButtonElement>(
          'button[aria-label="Add context"]',
        )!;
        expect(uploadTrigger).not.toBeNull();
        expect(uploadTrigger.disabled).toBe(true);
        expect(
          container
            .querySelector('[role="textbox"]')
            ?.getAttribute("aria-disabled"),
        ).toBe("true");
        await act(async () =>
          uploadTrigger.dispatchEvent(
            new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
          ),
        );
        expect(document.querySelector('[role="menu"]')).toBeNull();
        expect(onAttachmentRequest).not.toHaveBeenCalled();
        expect(
          container.querySelector<HTMLButtonElement>(
            'button[aria-label="Send message"]',
          )?.disabled,
        ).toBe(true);
        await act(async () =>
          expect(
            await composerRef.current!.submitWithText("Blocked prompt"),
          ).toBe(false),
        );
        expect(onSubmit).not.toHaveBeenCalled();
        expect(onDisabledClick).not.toHaveBeenCalled();
        await act(async () =>
          container.querySelector<HTMLElement>(".ProseMirror")!.click(),
        );
        expect(onDisabledClick).toHaveBeenCalledOnce();
        onDisabledClick.mockClear();
        blocked = false;
        await render();
      }
      const editor = container.querySelector<HTMLElement>(
        '[contenteditable="true"]',
      )!;
      expect(editor).not.toBeNull();
      expect(editor.getAttribute("aria-disabled")).toBe("false");
      await act(async () => composerRef.current!.setText("Staged draft"));
      const file = await attachFile();
      expect(files).toEqual([file]);
      const contextButton = container.querySelector<HTMLButtonElement>(
        'button[aria-label="Add context"]',
      )!;
      expect(contextButton.disabled).toBe(false);
      await act(async () =>
        contextButton.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
        ),
      );
      const option = Array.from(
        document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
      ).find((element) => element.textContent?.includes("Choose brief"))!;
      expect(option).toBeDefined();
      await act(async () => option.click());
      expect(onSelect).toHaveBeenCalledOnce();
      const contextRow = container.querySelector('[data-context-key="brief"]');
      expect(contextRow?.querySelectorAll("button")).toHaveLength(1);
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            'button[aria-label="Remove Brief context"]',
          )!
          .click();
      });
      expect(onRetry).not.toHaveBeenCalled();
      expect(onRemove).toHaveBeenCalledWith("brief");
      expect(onDisabledClick).not.toHaveBeenCalled();
      const send = container.querySelector<HTMLButtonElement>(
        'button[aria-label="Send message"]',
      )!;
      if (gate === "host") {
        expect(send.disabled).toBe(true);
        await act(async () => {
          send.click();
          editor.dispatchEvent(
            new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
          );
          editor.dispatchEvent(
            new KeyboardEvent("keydown", {
              key: "Enter",
              metaKey: true,
              bubbles: true,
            }),
          );
          editor.dispatchEvent(
            new KeyboardEvent("keydown", {
              key: "Enter",
              ctrlKey: true,
              bubbles: true,
            }),
          );
          expect(await composerRef.current!.submitWithText("Quick start")).toBe(
            false,
          );
        });
        expect(onSubmit).not.toHaveBeenCalled();
        expect(editor.textContent).toBe("Staged draft");
        expect(files).toEqual([file]);
      } else {
        expect(send.disabled).toBe(false);
      }
      blocked = false;
      await render();
      await act(async () => {
        expect(await composerRef.current!.submitWithText("Ready now")).toBe(
          true,
        );
      });
      expect(onSubmit).toHaveBeenCalledOnce();
      expect(onSubmit.mock.calls[0][0]).toBe("Ready now");
      expect(onSubmit.mock.calls[0][1]).toEqual([file]);
    },
  );

  it("preserves full-surface disabled semantics independently of the submit-only gate", async () => {
    const onAttachmentRequest = vi.fn();
    const { composerRef, onSubmit } = await mount({
      disabled: true,
      onAttachmentRequest,
      contextMenuItems: [
        { id: "brief", label: "Choose brief", onSelect: vi.fn() },
      ],
    });
    expect(container.querySelector('[contenteditable="true"]')).toBeNull();
    expect(
      container
        .querySelector('[role="textbox"]')
        ?.getAttribute("aria-disabled"),
    ).toBe("true");
    expect(
      container.querySelector<HTMLButtonElement>(
        'button[aria-label="Add context"]',
      )!.disabled,
    ).toBe(true);
    await act(async () =>
      expect(await composerRef.current!.submitWithText("Quick start")).toBe(
        false,
      ),
    );
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onAttachmentRequest).not.toHaveBeenCalled();
  });

  it.each(["disabled", "submissionDisabled", "submitting"] as const)(
    "rechecks %s after async submit preparation and rejects duplicate submissions",
    async (gate) => {
      let release!: (allowed: boolean) => void;
      const pending = new Promise<boolean>((resolve) => {
        release = resolve;
      });
      const onBeforeSubmit = vi.fn(() => pending);
      const onSubmit = vi.fn();
      const composerRef = React.createRef<TiptapComposerHandle>();
      const props = { onBeforeSubmit, onSubmit, composerRef };
      await mount(props);
      let submission!: Promise<boolean>;
      await act(async () => {
        submission = composerRef.current!.submitWithText("Ready to send");
        expect(await composerRef.current!.submitWithText("Duplicate")).toBe(
          false,
        );
      });
      expect(onBeforeSubmit).toHaveBeenCalledOnce();
      await mount({ ...props, [gate]: true });
      await act(async () => {
        release(true);
        expect(await submission).toBe(false);
      });
      expect(onSubmit).not.toHaveBeenCalled();
      expect(container.querySelector(".ProseMirror")?.textContent).toBe(
        "Keep the editable draft",
      );
    },
  );

  it("quick starts use the current files, model and immutable context without replacing the draft first", async () => {
    const contextItems = [
      { key: "brief", title: "Brief", context: "Snapshot" },
    ];
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const onSubmit = vi.fn().mockReturnValue(gate);
    const { composerRef } = await mount({
      contextItems,
      onSubmit,
      showModelSelector: true,
      availableModels: [
        {
          engine: "example",
          label: "Example",
          models: ["example-model"],
          configured: true,
        },
      ],
      selectedModel: "example-model",
      selectedEngine: "example",
      selectedEffort: "high",
      onModelChange: vi.fn(),
    });
    const file = await attachFile();
    let submission!: Promise<boolean>;
    await act(async () => {
      submission = composerRef.current!.submitWithText(
        "Create from the reference",
      );
    });
    expect(onSubmit).toHaveBeenCalledOnce();
    expect(onSubmit.mock.calls[0]).toMatchObject([
      "Create from the reference",
      [file],
      [],
      {
        model: "example-model",
        engine: "example",
        effort: "high",
        contextItems,
      },
    ]);
    expect(
      container.querySelector('[contenteditable="true"]')?.textContent,
    ).toBe("Keep the editable draft");
    contextItems[0].context = "Later change";
    expect(onSubmit.mock.calls[0][3].contextItems[0].context).toBe("Snapshot");
    await act(async () => {
      release();
      expect(await submission).toBe(true);
    });
    expect(
      container.querySelector('[contenteditable="true"]')?.textContent,
    ).toBe("");
  });

  it("returns false and retains the typed draft and files after a rejected quick start", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error("Submit unavailable"));
    let files: PromptComposerFile[] = [];
    const { composerRef } = await mount({
      onSubmit,
      onAttachmentsChange: (next) => {
        files = next;
      },
    });
    const file = await attachFile();
    await act(async () =>
      expect(await composerRef.current!.submitWithText("Quick start")).toBe(
        false,
      ),
    );
    expect(
      container.querySelector('[contenteditable="true"]')?.textContent,
    ).toBe("Keep the editable draft");
    expect(files).toEqual([file]);
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      "Submit unavailable",
    );
  });

  it.each(["pending", "error"] as const)(
    "quick starts cannot bypass %s context",
    async (status) => {
      const { composerRef, onSubmit } = await mount({
        contextItems: [{ key: "brief", title: "Brief", context: "", status }],
      });
      await act(async () =>
        expect(await composerRef.current!.submitWithText("Quick start")).toBe(
          false,
        ),
      );
      expect(onSubmit).not.toHaveBeenCalled();
      expect(
        container.querySelector('[contenteditable="true"]')?.textContent,
      ).toBe("Keep the editable draft");
    },
  );

  it("reports oversize context and keeps the draft instead of truncating or sending", async () => {
    const { composerRef, onSubmit } = await mount({
      contextItems: [
        { key: "brief", title: "Brief", context: "x".repeat(65536) },
      ],
    });
    await act(async () =>
      expect(await composerRef.current!.submitWithText("Quick start")).toBe(
        false,
      ),
    );
    expect(onSubmit).not.toHaveBeenCalled();
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "Context is too large",
    );
    expect(
      container.querySelector('[contenteditable="true"]')?.textContent,
    ).toBe("Keep the editable draft");
  });

  it.each(["configured", "missing", "unavailable"] as const)(
    "waits for shared provider readiness before submitting (%s)",
    async (resultingState) => {
      let resolveReadiness!: (
        state: "configured" | "missing" | "unavailable",
      ) => void;
      let publishReadiness!: (
        state: "configured" | "missing" | "unavailable",
      ) => void;
      const readiness = new Promise<"configured" | "missing" | "unavailable">(
        (resolve) => {
          resolveReadiness = resolve;
        },
      );
      const composerRef = React.createRef<TiptapComposerHandle>();
      const onSubmit = vi.fn();
      const fetchReadiness = vi.fn(() => readiness);
      function ReadinessComposer() {
        const [state, setState] = React.useState<
          "unknown" | "configured" | "missing" | "unavailable"
        >("unknown");
        publishReadiness = setState;
        return (
          <ComposerRuntimeAdaptersProvider
            adapters={{
              models: {
                useAgentEngineConfigured: () => ({
                  state,
                  missing: state === "missing",
                }),
                fetchAgentEngineConfiguredState: fetchReadiness,
                BuilderSetupCard: () => <div data-testid="provider-setup" />,
                ProviderSettingsLink: () => <a href="/settings/model">Model</a>,
              },
            }}
          >
            <PromptComposer
              composerRef={composerRef}
              onSubmit={onSubmit}
              initialText="Keep my draft"
              initialTextKey="gate"
              showModelSelector={false}
              requireAgentEngine
              includeDefaultSlashSkills={false}
            />
          </ComposerRuntimeAdaptersProvider>
        );
      }
      await act(async () => root.render(<ReadinessComposer />));

      const editor = container.querySelector<HTMLElement>(
        '[contenteditable="true"]',
      )!;
      const sendButton = container.querySelector<HTMLButtonElement>(
        '[data-agent-composer-slot="send-button"]',
      )!;
      await act(async () => sendButton.click());

      expect(fetchReadiness).toHaveBeenCalledWith(true, {
        fresh: false,
        timeoutMs: 10_000,
      });
      expect(editor.getAttribute("contenteditable")).toBe("true");
      expect(sendButton.disabled).toBe(true);
      expect(sendButton.getAttribute("aria-busy")).toBe("true");
      expect(sendButton.querySelector(".animate-spin")).not.toBeNull();
      expect(onSubmit).not.toHaveBeenCalled();

      await act(async () =>
        composerRef.current!.setText("Typed while readiness was checking"),
      );
      await act(async () => {
        resolveReadiness(resultingState);
        publishReadiness(resultingState);
        await readiness;
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      const settingsLinks = () =>
        [
          ...container.querySelectorAll<HTMLAnchorElement>(
            '[data-notice="provider-status-unavailable"] a[href="/settings/model"]',
          ),
        ].map((link) => link.textContent);
      const expectedLinks = resultingState === "unavailable" ? ["Model"] : [];
      expect(settingsLinks()).toEqual(expectedLinks);
      if (resultingState === "configured") {
        expect(onSubmit).toHaveBeenCalledOnce();
        expect(onSubmit.mock.calls[0]?.[0]).toBe(
          "Typed while readiness was checking",
        );
        expect(container.querySelector('[data-testid="provider-setup"]')).toBe(
          null,
        );
      } else if (resultingState === "missing") {
        expect(onSubmit).not.toHaveBeenCalled();
        expect(
          container.querySelector('[data-testid="provider-setup"]'),
        ).not.toBeNull();
        expect(editor.getAttribute("contenteditable")).toBe("false");
        expect(editor.textContent).toBe("Typed while readiness was checking");
      } else {
        expect(onSubmit).not.toHaveBeenCalled();
        expect(
          container.querySelector('[data-testid="provider-setup"]'),
        ).toBeNull();
        expect(editor.getAttribute("contenteditable")).toBe("true");
        expect(editor.textContent).toBe("Typed while readiness was checking");
        expect(sendButton.disabled).toBe(false);
        expect(sendButton.getAttribute("aria-busy")).toBeNull();
        const statuses = Array.from(
          container.querySelectorAll('[role="status"], [role="alert"]'),
        ).filter((status) => status.textContent?.trim());
        expect(statuses).toHaveLength(1);
        expect(statuses[0]?.textContent).toContain(
          "agentChat.setup.providerStatusUnavailable",
        );
        const retryButtons = [...container.querySelectorAll("button")].filter(
          (button) => button.textContent?.trim() === "agentChat.common.retry",
        );
        expect(retryButtons).toHaveLength(1);
        const dispatch = vi.spyOn(window, "dispatchEvent");
        await act(async () => retryButtons[0]?.click());
        expect(dispatch).toHaveBeenCalledWith(
          expect.objectContaining({ type: "agent-engine:configured-changed" }),
        );
        dispatch.mockRestore();
      }

      expect(settingsLinks()).toEqual(expectedLinks);
    },
  );

  it("checks the host's readiness source before and while sending", async () => {
    const source = {
      statusUrl: "https://clips.example.test/_agent-native/agent-engine/status",
      credentials: "include" as const,
    };
    const composerRef = React.createRef<TiptapComposerHandle>();
    const onSubmit = vi.fn();
    const useReadiness = vi.fn((..._args: unknown[]) => ({
      state: "configured" as const,
      missing: false,
    }));
    const fetchReadiness = vi.fn(async () => "configured" as const);
    await act(async () =>
      root.render(
        <ComposerRuntimeAdaptersProvider
          adapters={{
            models: {
              useAgentEngineConfigured: useReadiness,
              fetchAgentEngineConfiguredState: fetchReadiness,
            },
          }}
        >
          <PromptComposer
            composerRef={composerRef}
            onSubmit={onSubmit}
            showModelSelector={false}
            requireAgentEngine
            agentEngineSource={source}
            includeDefaultSlashSkills={false}
          />
        </ComposerRuntimeAdaptersProvider>,
      ),
    );
    await act(async () =>
      expect(await composerRef.current?.submitWithText("Ready")).toBe(true),
    );

    expect(useReadiness).toHaveBeenLastCalledWith(true, { source });
    expect(fetchReadiness).toHaveBeenCalledWith(true, {
      fresh: false,
      timeoutMs: 10_000,
      source,
    });
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it("resumes an unchanged draft after a blocked send becomes configured", async () => {
    const composerRef = React.createRef<TiptapComposerHandle>();
    const onSubmit = vi.fn();
    let publishReadiness!: (
      state: "unknown" | "configured" | "missing",
    ) => void;
    let readiness: "missing" | "configured" = "missing";

    function ReadinessComposer() {
      const [state, setState] = React.useState<
        "unknown" | "configured" | "missing"
      >("unknown");
      publishReadiness = setState;
      const fetchReadiness = async () => {
        const result = readiness;
        setState(result);
        return result;
      };
      return (
        <ComposerRuntimeAdaptersProvider
          adapters={{
            models: {
              useAgentEngineConfigured: () => ({
                state,
                missing: state === "missing",
              }),
              fetchAgentEngineConfiguredState: fetchReadiness,
              BuilderSetupCard: () => <div data-testid="provider-setup" />,
            },
          }}
        >
          <PromptComposer
            composerRef={composerRef}
            onSubmit={onSubmit}
            initialText="Keep this prompt"
            initialTextKey="held-provider-draft"
            showModelSelector={false}
            requireAgentEngine
            includeDefaultSlashSkills={false}
          />
        </ComposerRuntimeAdaptersProvider>
      );
    }

    await act(async () => root.render(<ReadinessComposer />));
    const sendButton = container.querySelector<HTMLButtonElement>(
      '[data-agent-composer-slot="send-button"]',
    )!;
    await act(async () => sendButton.click());

    expect(onSubmit).not.toHaveBeenCalled();
    expect(container.querySelector('[data-testid="provider-setup"]')).not.toBe(
      null,
    );
    expect(container.querySelector(".ProseMirror")?.textContent).toBe(
      "Keep this prompt",
    );

    readiness = "configured";
    await act(async () => {
      publishReadiness("configured");
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(onSubmit).toHaveBeenCalledOnce();
    expect(onSubmit.mock.calls[0]?.[0]).toBe("Keep this prompt");
  });

  it("does not resume a blocked draft after the user edits it", async () => {
    const composerRef = React.createRef<TiptapComposerHandle>();
    const onSubmit = vi.fn();
    let publishReadiness!: (
      state: "unknown" | "configured" | "missing",
    ) => void;
    let readiness: "missing" | "configured" = "missing";

    function ReadinessComposer() {
      const [state, setState] = React.useState<
        "unknown" | "configured" | "missing"
      >("unknown");
      publishReadiness = setState;
      const fetchReadiness = async () => {
        const result = readiness;
        setState(result);
        return result;
      };
      return (
        <ComposerRuntimeAdaptersProvider
          adapters={{
            models: {
              useAgentEngineConfigured: () => ({
                state,
                missing: state === "missing",
              }),
              fetchAgentEngineConfiguredState: fetchReadiness,
              BuilderSetupCard: () => <div data-testid="provider-setup" />,
            },
          }}
        >
          <PromptComposer
            composerRef={composerRef}
            onSubmit={onSubmit}
            initialText="Keep this prompt"
            initialTextKey="edited-provider-draft"
            showModelSelector={false}
            requireAgentEngine
            includeDefaultSlashSkills={false}
          />
        </ComposerRuntimeAdaptersProvider>
      );
    }

    await act(async () => root.render(<ReadinessComposer />));
    const sendButton = container.querySelector<HTMLButtonElement>(
      '[data-agent-composer-slot="send-button"]',
    )!;
    await act(async () => sendButton.click());
    expect(container.querySelector('[data-testid="provider-setup"]')).not.toBe(
      null,
    );

    await act(async () => composerRef.current!.setText("Edited while blocked"));
    readiness = "configured";
    await act(async () => {
      publishReadiness("configured");
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(onSubmit).not.toHaveBeenCalled();
    expect(container.querySelector(".ProseMirror")?.textContent).toBe(
      "Edited while blocked",
    );
  });

  it("lets a raw host composer submit while its agent provider status is unresolved", async () => {
    const { composerRef, onSubmit } = await mount({
      requireAgentEngine: false,
      modelStatusChecksEnabled: false,
    });

    await act(async () => {
      expect(
        await composerRef.current!.submitWithText("Queue while unresolved"),
      ).toBe(true);
    });

    expect(onSubmit).toHaveBeenCalledOnce();
    expect(onSubmit.mock.calls[0]?.[0]).toBe("Queue while unresolved");
    expect(
      container.querySelector('[data-testid="provider-setup"]'),
    ).toBeNull();
  });

  it("submits edits made while an async readiness check is pending", async () => {
    let resolveReadiness!: (ready: boolean) => void;
    const readiness = new Promise<boolean>((resolve) => {
      resolveReadiness = resolve;
    });
    let resolveSubmit!: () => void;
    const submission = new Promise<void>((resolve) => {
      resolveSubmit = resolve;
    });
    const onBeforeSubmit = vi.fn(() => readiness);
    const { composerRef, onSubmit } = await mount({ onBeforeSubmit });
    onSubmit.mockReturnValue(submission);
    const editor = container.querySelector<HTMLElement>(
      '[contenteditable="true"]',
    )!;

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>('button[aria-label="Send message"]')!
        .click();
    });
    expect(onBeforeSubmit).toHaveBeenCalledOnce();

    await act(async () =>
      composerRef.current!.setText("Updated while checking readiness"),
    );
    await act(async () => {
      resolveReadiness(true);
      await readiness;
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(onSubmit).toHaveBeenCalledOnce();
    expect(onSubmit.mock.calls[0][0]).toBe("Updated while checking readiness");
    await act(async () => composerRef.current!.setText("Next draft"));
    await act(async () => {
      resolveSubmit();
      await submission;
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(editor.textContent).toBe("Next draft");
  });

  it("uses context items updated during the readiness check", async () => {
    let resolveReadiness!: (ready: boolean) => void;
    const readiness = new Promise<boolean>((resolve) => {
      resolveReadiness = resolve;
    });
    const initialContext: AgentChatContextItem = {
      key: "source:initial",
      title: "Initial source",
      context: "initial source",
    };
    const updatedContext: AgentChatContextItem = {
      key: "source:updated",
      title: "Updated source",
      context: "updated source",
    };
    let updateContextItems!: React.Dispatch<
      React.SetStateAction<AgentChatContextItem[]>
    >;
    const onBeforeSubmit = vi.fn(() => readiness);
    const onSubmit = vi.fn();
    const composerRef = React.createRef<TiptapComposerHandle>();
    function ContextPrompt() {
      const [contextItems, setContextItems] = React.useState([initialContext]);
      updateContextItems = setContextItems;
      return (
        <PromptComposer
          composerRef={composerRef}
          onSubmit={onSubmit}
          onBeforeSubmit={onBeforeSubmit}
          contextItems={contextItems}
          initialText="Submit with current context"
          initialTextKey="context-refresh"
          showModelSelector={false}
          modelStatusChecksEnabled={false}
          includeDefaultSlashSkills={false}
          voiceEnabled={false}
        />
      );
    }

    await act(async () => root.render(<ContextPrompt />));
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>('button[aria-label="Send message"]')!
        .click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(onBeforeSubmit).toHaveBeenCalledOnce();

    await act(async () => updateContextItems([updatedContext]));
    await act(async () => {
      resolveReadiness(true);
      await readiness;
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(onSubmit).toHaveBeenCalledOnce();
    expect(onSubmit.mock.calls[0][3].contextItems).toEqual([updatedContext]);
  });

  it("uses the latest host submit callback after readiness resolves", async () => {
    let resolveReadiness!: (ready: boolean) => void;
    const readiness = new Promise<boolean>((resolve) => {
      resolveReadiness = resolve;
    });
    let updateSelection!: React.Dispatch<React.SetStateAction<string>>;
    const initialSubmit = vi.fn();
    const updatedSubmit = vi.fn();
    const composerRef = React.createRef<TiptapComposerHandle>();
    const onBeforeSubmit = vi.fn(() => readiness);
    function SelectionPrompt() {
      const [selection, setSelection] = React.useState("initial");
      updateSelection = setSelection;
      return (
        <PromptComposer
          composerRef={composerRef}
          onSubmit={(text) =>
            (selection === "initial" ? initialSubmit : updatedSubmit)(text)
          }
          onBeforeSubmit={onBeforeSubmit}
          initialText="Submit after selection changes"
          initialTextKey="selection-refresh"
          showModelSelector={false}
          modelStatusChecksEnabled={false}
          includeDefaultSlashSkills={false}
          voiceEnabled={false}
        />
      );
    }

    await act(async () => root.render(<SelectionPrompt />));
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>('button[aria-label="Send message"]')!
        .click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(onBeforeSubmit).toHaveBeenCalledOnce();

    await act(async () => updateSelection("updated"));
    await act(async () => {
      resolveReadiness(true);
      await readiness;
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(initialSubmit).not.toHaveBeenCalled();
    expect(updatedSubmit).toHaveBeenCalledOnce();
    expect(updatedSubmit).toHaveBeenCalledWith(
      "Submit after selection changes",
    );
  });

  it.each([
    ["in the same paragraph", " "],
    ["in a new paragraph", "\n"],
  ])(
    "removes an appended submitted prompt and keeps a follow-up $0",
    async (_placement, separator) => {
      let resolveSubmit!: () => void;
      const submission = new Promise<void>((resolve) => {
        resolveSubmit = resolve;
      });
      const { composerRef, onSubmit } = await mount({
        initialText: "Submitted prompt",
        initialTextKey: "submitted-prefix-follow-up",
      });
      onSubmit.mockReturnValue(submission);

      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            'button[aria-label="Send message"]',
          )!
          .click();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(onSubmit).toHaveBeenCalledOnce();

      await act(async () =>
        composerRef.current!.setText(`Submitted prompt${separator}Follow-up`),
      );
      expect(
        container.querySelector('[contenteditable="true"]')?.textContent,
      ).toBe(`Submitted prompt${separator === "\n" ? "" : " "}Follow-up`);
      const editor = container.querySelector<HTMLElement>(
        '[contenteditable="true"]',
      )!;
      await act(async () => {
        resolveSubmit();
        await submission;
        for (
          let attempt = 0;
          attempt < 10 && editor.textContent !== "Follow-up";
          attempt++
        ) {
          await new Promise((resolve) => setTimeout(resolve, 0));
        }
      });

      expect(editor.textContent?.trim()).toBe("Follow-up");
    },
  );

  it("cleans submitted attachments and keeps later attachment and reference edits", async () => {
    let resolveSubmit!: () => void;
    const submission = new Promise<void>((resolve) => {
      resolveSubmit = resolve;
    });
    let currentFiles: File[] = [];
    const { composerRef, onSubmit } = await mount({
      onAttachmentsChange: (files) => {
        currentFiles = files;
      },
    });
    onSubmit.mockReturnValue(submission);
    const submittedFile = await attachFile("reference.pdf");
    const otherSubmittedFile = await attachFile("submitted.pdf");
    await act(async () =>
      composerRef.current!.insertReference({
        label: "Submitted reference",
        refType: "file",
        refId: "submitted-reference",
        slotKey: "document",
      }),
    );

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>('button[aria-label="Send message"]')!
        .click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(onSubmit).toHaveBeenCalledOnce();
    expect(onSubmit.mock.calls[0][2]).toContainEqual(
      expect.objectContaining({
        refId: "submitted-reference",
        slotKey: "document",
      }),
    );
    expect(onSubmit.mock.calls[0][3].attachments).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ file: submittedFile }),
        expect.objectContaining({ file: otherSubmittedFile }),
      ]),
    );

    const replacementFile = await attachFile("reference.pdf");
    const laterFile = await attachFile("later-reference.pdf");
    await act(async () => {
      composerRef.current!.setText("Next draft");
      composerRef.current!.insertReference({
        label: "Later reference",
        refType: "file",
        refId: "later-reference",
        slotKey: "document",
      });
    });

    await act(async () => {
      resolveSubmit();
      await submission;
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(currentFiles).toEqual([replacementFile, laterFile]);
    expect(
      container.querySelector('[contenteditable="true"]')?.textContent,
    ).toBe("Next draft");
    expect(container.textContent).toContain("Later reference");
    expect(container.textContent).not.toContain("Submitted reference");
  });

  it("deduplicates a same-content follow-up after a rejected submission", async () => {
    let rejectSubmit!: (error: Error) => void;
    const submission = new Promise<void>((_resolve, reject) => {
      rejectSubmit = reject;
    });
    let resolveSubmissionSettled!: () => void;
    const submissionSettled = new Promise<void>((resolve) => {
      resolveSubmissionSettled = resolve;
    });
    let submissionStarted = false;
    let currentFiles: File[] = [];
    const { onSubmit } = await mount({
      onAttachmentsChange: (files) => {
        currentFiles = files;
      },
      onSubmissionPendingChange: (pending) => {
        if (!pending && submissionStarted) resolveSubmissionSettled();
      },
    });
    onSubmit.mockImplementation(() => {
      submissionStarted = true;
      return submission;
    });
    const originalFile = await attachFile();

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>('button[aria-label="Send message"]')!
        .click();
      await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    });

    await attachFile();
    rejectSubmit(new Error("send failed"));
    await act(async () => {
      await submission.catch(() => undefined);
      await submissionSettled;
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(currentFiles).toEqual([originalFile]);
  });

  it.each(["click", "enter"])(
    "allows %s steering past a nonremovable failed persisted source",
    async (method) => {
      const onSubmit = vi.fn();
      const remove = vi.fn();
      const source: AgentChatContextItem = {
        key: "system-source:qa",
        title: "QA reference",
        context: "systemId=qa; sourceId=qa",
        status: "error",
        statusMessage: "Source read failed",
        removable: false,
        blocksSubmission: false,
      };
      await act(async () => {
        root.render(
          React.createElement(PromptComposer, {
            onSubmit,
            contextItems: [source],
            onRemoveContextItem: remove,
            initialText: "Try a different direction",
            initialTextKey: "nonblocking-source",
            showModelSelector: false,
            modelStatusChecksEnabled: false,
            attachmentsEnabled: false,
            includeDefaultSlashSkills: false,
          }),
        );
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(
        container.querySelector(
          'button[aria-label="Remove QA reference context"]',
        ),
      ).toBeNull();
      expect(
        container
          .querySelector('[data-context-key="system-source:qa"]')
          ?.getAttribute("title"),
      ).toBe("Source read failed");
      await act(async () => {
        if (method === "click")
          container
            .querySelector<HTMLButtonElement>(
              'button[aria-label="Send message"]',
            )!
            .click();
        else
          container
            .querySelector('[contenteditable="true"]')!
            .dispatchEvent(
              new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
            );
      });
      expect(onSubmit).toHaveBeenCalledOnce();
      expect(onSubmit.mock.calls[0][3].contextItems).toEqual([source]);
      expect(remove).not.toHaveBeenCalled();
    },
  );
  it("renders a noninteractive context chip with only removal and blocks submission until ready", async () => {
    const onSubmit = vi.fn();
    const onRemoveContextItem = vi.fn();
    const onRetryContextItem = vi.fn();
    const composerRef = React.createRef<TiptapComposerHandle>();
    const item: AgentChatContextItem = {
      key: "brief",
      title: "Brief",
      context: "Original context",
      status: "pending",
    };
    const render = async () => {
      await act(async () => {
        root.render(
          React.createElement(PromptComposer, {
            contextItems: [item],
            onRemoveContextItem,
            onRetryContextItem,
            composerRef,
            onSubmit,
            initialText: "Review",
            initialTextKey: "context-test",
            showModelSelector: false,
            modelStatusChecksEnabled: false,
            attachmentsEnabled: false,
            includeDefaultSlashSkills: false,
          }),
        );
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    };
    await render();
    expect(
      container
        .querySelector('[data-context-key="brief"]')
        ?.closest('[data-agent-composer-slot="root"]'),
    ).not.toBeNull();
    const clickSend = async () => {
      await act(async () =>
        container
          .querySelector<HTMLButtonElement>(
            'button[aria-label="Send message"]',
          )!
          .click(),
      );
    };
    const pressEnter = async () => {
      await act(async () =>
        container
          .querySelector('[contenteditable="true"]')!
          .dispatchEvent(
            new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
          ),
      );
    };
    await clickSend();
    await pressEnter();
    expect(onSubmit).not.toHaveBeenCalled();
    item.status = "error";
    await render();
    await clickSend();
    await pressEnter();
    expect(onSubmit).not.toHaveBeenCalled();
    const contextRow = container.querySelector('[data-context-key="brief"]')!;
    expect(contextRow.className).toContain("h-5");
    expect(contextRow.querySelector("span")?.textContent).toBe("Brief");
    expect(contextRow.querySelectorAll("button")).toHaveLength(1);
    expect(
      contextRow.querySelector('[aria-label="Context failed"]'),
    ).not.toBeNull();
    const retryContext = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Retry Brief context"]',
    );
    expect(retryContext).not.toBeNull();
    expect(contextRow.contains(retryContext)).toBe(false);
    await act(async () => retryContext!.click());
    expect(onRetryContextItem).toHaveBeenCalledWith("brief");
    await act(async () => {
      contextRow
        .querySelector<HTMLButtonElement>(
          'button[aria-label="Remove Brief context"]',
        )!
        .click();
    });
    expect(onRetryContextItem).toHaveBeenCalledOnce();
    expect(onRemoveContextItem).toHaveBeenCalledWith("brief");
    expect(
      container.querySelector('[data-context-key="brief"]'),
    ).not.toBeNull();
    item.removable = false;
    await render();
    const nonremovableContextRow = container.querySelector(
      '[data-context-key="brief"]',
    )!;
    expect(nonremovableContextRow.querySelectorAll("button")).toHaveLength(0);
    expect(
      container.querySelector('button[aria-label="Retry Brief context"]'),
    ).not.toBeNull();
    item.status = "ready";
    await render();
    await clickSend();
    expect(onSubmit).toHaveBeenCalledOnce();
    const [text, , references, options] = onSubmit.mock.calls[0];
    expect(text).toBe("Review");
    expect(references).toEqual([]);
    expect(options.contextItems).toEqual([item]);
    item.context = "Changed later";
    expect(options.contextItems[0].context).toBe("Original context");
    expect(Object.isFrozen(options.contextItems[0])).toBe(true);
  });

  it("keeps context chips inert except for the remove button", async () => {
    const onInspectContextItem = vi.fn();
    const onRemoveContextItem = vi.fn();
    await mount({
      contextItems: [
        { key: "brief", title: "Brief", context: "Original context" },
      ],
      onRemoveContextItem,
      onInspectContextItem,
    });

    const contextChip = container.querySelector('[data-context-key="brief"]')!;
    expect(contextChip.querySelector("span")?.textContent).toBe("Brief");
    expect(contextChip.querySelectorAll("button")).toHaveLength(1);
    expect(
      contextChip.querySelector('button[aria-label="Remove Brief context"]'),
    ).not.toBeNull();
    expect(contextChip.className).toContain("h-5");
    await act(async () => contextChip.click());
    expect(onInspectContextItem).not.toHaveBeenCalled();
  });
});
