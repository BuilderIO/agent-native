// @vitest-environment happy-dom

import { waitFor } from "@testing-library/react";
import { act, createRef, type ComponentProps, type Ref } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  composerPopoverSide,
  MentionPopover,
  type MentionPopoverRef,
} from "./MentionPopover.js";
import { ComposerRuntimeAdaptersProvider } from "./runtime-adapters.js";
import type { MentionItem } from "./types.js";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

const items: MentionItem[] = [
  {
    id: "member:alice",
    label: "Alice",
    source: "host",
    refType: "member",
    section: "People",
  },
  {
    id: "ai:claude",
    label: "Claude Haiku 5.5",
    source: "host",
    refType: "ai",
    section: "Agents",
  },
];

function rowLabels(keepSectionOrder: boolean) {
  act(() => {
    root.render(
      <MentionPopover
        type="@"
        position={{ top: 400, left: 0, width: 320 }}
        mentionItems={items}
        skills={[]}
        isLoading={false}
        query=""
        onSelectMention={() => undefined}
        onSelectSkill={() => undefined}
        onClose={() => undefined}
        keepSectionOrder={keepSectionOrder}
      />,
    );
  });
  return [...document.querySelectorAll("[data-mention-index]")].map(
    (row) => row.textContent,
  );
}

describe("mention sections", () => {
  it("puts the default search's agents first", () => {
    expect(rowLabels(false)).toEqual(["Claude Haiku 5.5", "Alice"]);
  });

  it("keeps a host's own order, even for a section named Agents", () => {
    expect(rowLabels(true)).toEqual(["Alice", "Claude Haiku 5.5"]);
  });
});

describe("host popover options", () => {
  const appItems: MentionItem[] = [
    ...["Mail", "Calendar", "Docs"].map((label) => ({
      id: `app:${label}`,
      label,
      source: "host",
      refType: "app",
      section: "Apps",
    })),
    ...items,
  ];

  function renderWith(
    props: Partial<ComponentProps<typeof MentionPopover>> & {
      ref?: Ref<MentionPopoverRef>;
    },
  ) {
    act(() => {
      root.render(
        <MentionPopover
          type="@"
          position={{ top: 400, left: 0, width: 320 }}
          mentionItems={appItems}
          skills={[]}
          isLoading={false}
          query=""
          onSelectMention={() => undefined}
          onSelectSkill={() => undefined}
          onClose={() => undefined}
          {...props}
        />,
      );
    });
    return [...document.querySelectorAll("[data-mention-index]")].map(
      (row) => row.textContent,
    );
  }

  it("draws leading sections before the default search's agents", () => {
    expect(renderWith({ leadingSections: ["Apps"] })).toEqual([
      "Mail",
      "Calendar",
      "Docs",
      "Claude Haiku 5.5",
      "Alice",
    ]);
  });

  it("caps each section and lets the arrow keys reach only the shown rows", () => {
    const ref = createRef<MentionPopoverRef>();
    expect(
      renderWith({ leadingSections: ["Apps"], maxRowsPerSection: 2, ref }),
    ).toEqual(["Mail", "Calendar", "Claude Haiku 5.5", "Alice"]);
    act(() => ref.current?.moveUp());
    expect(ref.current?.getSelectedMention()?.label).toBe("Alice");
  });

  it("shows key hints only when asked", () => {
    renderWith({});
    expect(document.querySelector("[data-mention-key-hints]")).toBeNull();
    renderWith({ showKeyHints: true });
    expect(
      document.querySelector("[data-mention-key-hints]")?.textContent,
    ).toBe("↑↓ move↵ tagesc close");
    expect(
      document.querySelector('[aria-selected="true"] [data-mention-key-hint]'),
    ).not.toBeNull();
  });
});

describe("placement", () => {
  const manyItems: MentionItem[] = Array.from({ length: 26 }, (_, i) => ({
    id: `file:${i}`,
    label: `File ${i}`,
    source: "host",
    refType: "file",
    section: "Files",
  }));

  beforeEach(() => {
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(800);
    vi.spyOn(window, "innerWidth", "get").mockReturnValue(1280);
  });

  afterEach(() => vi.restoreAllMocks());

  async function renderAt(
    position: NonNullable<ComponentProps<typeof MentionPopover>["position"]>,
    mentionItems: MentionItem[],
    alignToCaret = false,
  ) {
    await act(async () => {
      root.render(
        <MentionPopover
          type="@"
          position={position}
          alignToCaret={alignToCaret}
          mentionItems={mentionItems}
          skills={[]}
          isLoading={false}
          query="m"
          onSelectMention={() => undefined}
          onSelectSkill={() => undefined}
          onClose={() => undefined}
        />,
      );
    });
    return waitFor(() => {
      const panel = document.querySelector<HTMLElement>(
        '[data-agent-native-mention-popover="true"]',
      );
      const match = panel?.parentElement?.style.transform.match(
        /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/,
      );
      if (!panel || !match) throw new Error("the popover is not placed yet");
      return {
        side: panel.getAttribute("data-side"),
        x: Number(match[1]),
        y: Number(match[2]),
      };
    });
  }

  function close() {
    act(() => {
      root.render(
        <MentionPopover
          type="@"
          position={null}
          mentionItems={[]}
          skills={[]}
          isLoading={false}
          query=""
          onSelectMention={() => undefined}
          onSelectSkill={() => undefined}
          onClose={() => undefined}
        />,
      );
    });
  }

  it("picks a side from the max height: above when it fits, else the roomier side", () => {
    const maxHeight = 440;
    expect(
      composerPopoverSide({
        top: 696,
        bottom: 776,
        viewportHeight: 800,
        maxHeight,
      }),
    ).toBe("top");
    expect(
      composerPopoverSide({
        top: 40,
        bottom: 120,
        viewportHeight: 800,
        maxHeight,
      }),
    ).toBe("bottom");
    expect(
      composerPopoverSide({
        top: 242,
        bottom: 358,
        viewportHeight: 800,
        maxHeight,
      }),
    ).toBe("bottom");
    expect(
      composerPopoverSide({
        top: 380,
        bottom: 460,
        viewportHeight: 800,
        maxHeight,
      }),
    ).toBe("top");
  });

  it("doesn't flip when the item count changes while open", async () => {
    const home = { top: 242, bottom: 358, left: 380, width: 300 };
    const opened = await renderAt(home, items);
    expect(opened.side).toBe("bottom");
    expect(opened.y).toBe(358 + 8);
    expect((await renderAt(home, manyItems)).side).toBe("bottom");
    expect((await renderAt(home, items.slice(0, 1))).side).toBe("bottom");

    close();
    const docked = { top: 696, bottom: 776, left: 296, width: 300 };
    expect((await renderAt(docked, items.slice(0, 1))).side).toBe("top");
    expect((await renderAt(docked, manyItems)).side).toBe("top");
  });

  it("starts at the trigger character, clamped to the viewport", async () => {
    const at = (caretLeft: number) =>
      renderAt(
        { top: 696, bottom: 776, left: 296, width: 300, caretLeft },
        items,
        true,
      );
    expect((await at(500)).x).toBe(492);
    close();
    expect((await at(1200)).x).toBe(1280 - 308);
    close();
    expect((await at(4)).x).toBe(8);
  });
});

describe("listbox semantics", () => {
  it("exposes the rows as options and reports the highlighted one", () => {
    const popover = createRef<MentionPopoverRef>();
    const onActiveOptionChange = vi.fn();
    act(() => {
      root.render(
        <MentionPopover
          ref={popover}
          type="@"
          position={{ top: 400, left: 0, width: 320 }}
          mentionItems={items}
          skills={[]}
          isLoading={false}
          query=""
          onSelectMention={() => undefined}
          onSelectSkill={() => undefined}
          onClose={() => undefined}
          listboxId="mentions"
          onActiveOptionChange={onActiveOptionChange}
        />,
      );
    });
    const listbox = document.getElementById("mentions");
    expect(listbox?.getAttribute("role")).toBe("listbox");
    expect(listbox?.getAttribute("aria-label")).toBe("Add context");
    expect(
      document
        .querySelector('[data-agent-native-mention-popover="true"]')
        ?.getAttribute("aria-label"),
    ).toBe("Add context");
    const options = [...document.querySelectorAll('[role="option"]')];
    expect(options.map((option) => option.id)).toEqual([
      "mentions-option-0",
      "mentions-option-1",
    ]);
    expect(
      options.map((option) => option.getAttribute("aria-selected")),
    ).toEqual(["true", "false"]);
    const group = options[0]?.closest('[role="group"]');
    expect(
      document.getElementById(group?.getAttribute("aria-labelledby") ?? "")
        ?.textContent,
    ).toBe("Agents");
    expect(onActiveOptionChange).toHaveBeenLastCalledWith("mentions-option-0");

    act(() => popover.current?.moveDown());
    expect(onActiveOptionChange).toHaveBeenLastCalledWith("mentions-option-1");
    expect(
      document
        .getElementById("mentions-option-1")
        ?.getAttribute("aria-selected"),
    ).toBe("true");

    act(() => root.render(<></>));
    expect(onActiveOptionChange).toHaveBeenLastCalledWith(undefined);
  });
});

describe("provider section names", () => {
  it("translates a provider label that is a catalog key and keeps a plain one", () => {
    const providerItems: MentionItem[] = [
      {
        id: "chat:1",
        label: "Planning chat",
        source: "chats",
        refType: "chat",
        section: "composerSources.group",
      },
      {
        id: "mail:1",
        label: "Weekly digest",
        source: "mail",
        refType: "email",
        section: "Emails",
      },
    ];
    act(() => {
      root.render(
        <ComposerRuntimeAdaptersProvider
          adapters={{
            translate: (key, options) =>
              key === "composerSources.group"
                ? "Conversations"
                : String(options?.defaultValue ?? key),
          }}
        >
          <MentionPopover
            type="@"
            position={{ top: 400, left: 0, width: 320 }}
            mentionItems={providerItems}
            skills={[]}
            isLoading={false}
            query=""
            onSelectMention={() => undefined}
            onSelectSkill={() => undefined}
            onClose={() => undefined}
            keepSectionOrder
          />
        </ComposerRuntimeAdaptersProvider>,
      );
    });
    const headers = [...document.querySelectorAll('[role="group"]')].map(
      (group) =>
        document.getElementById(group.getAttribute("aria-labelledby") ?? "")
          ?.textContent,
    );
    expect(headers).toEqual(["Conversations", "Emails"]);
  });
});
