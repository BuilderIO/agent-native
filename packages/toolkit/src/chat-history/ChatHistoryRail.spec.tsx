// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ActionButton, IconButton } from "../design-system/agentkit-base-ui.js";
import { defineDesignSystem } from "../design-system/definition.js";
import { ToolkitProvider } from "../provider.js";
import type { ChatHistoryItem } from "./ChatHistoryList.js";
import {
  ChatHistoryRail,
  DefaultChatHistoryRailView,
} from "./ChatHistoryRail.js";

const railLabels = {
  newChat: "New chat",
  showMore: "Show more chats",
  showLess: "Show fewer chats",
};

function makeItems(count: number): ChatHistoryItem[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `thread-${index + 1}`,
    title: `Chat ${index + 1}`,
  }));
}

describe("ChatHistoryRail", () => {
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
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("shows five recent chats before progressively disclosing up to fifteen", () => {
    act(() => {
      root.render(
        <ChatHistoryRail
          items={makeItems(20)}
          onSelect={() => {}}
          onNewChat={() => {}}
          railLabels={railLabels}
        />,
      );
    });

    expect(container.querySelectorAll(".an-chat-history-row")).toHaveLength(5);
    const disclosure = container.querySelector<HTMLButtonElement>(
      ".an-chat-history-rail__disclosure",
    );
    expect(disclosure?.getAttribute("aria-label")).toBe("Show more chats");

    act(() => disclosure?.click());
    expect(container.querySelectorAll(".an-chat-history-row")).toHaveLength(15);
    expect(disclosure?.getAttribute("aria-label")).toBe("Show fewer chats");

    act(() => disclosure?.click());
    expect(container.querySelectorAll(".an-chat-history-row")).toHaveLength(5);
  });

  it("keeps the flat rail's list-level empty state", () => {
    act(() => {
      root.render(
        <ChatHistoryRail
          items={[]}
          onSelect={() => {}}
          onNewChat={() => {}}
          railLabels={railLabels}
          emptyLabel="No chats yet"
        />,
      );
    });

    expect(
      container.querySelector(".an-chat-history__state")?.textContent,
    ).toBe("No chats yet");
  });

  it("changes the disclosure glyph with its state, even when both labels match", () => {
    act(() => {
      root.render(
        <ChatHistoryRail
          items={makeItems(8)}
          onSelect={() => {}}
          onNewChat={() => {}}
          railLabels={{ ...railLabels, showMore: "Chats", showLess: "Chats" }}
        />,
      );
    });

    const disclosure = container.querySelector<HTMLButtonElement>(
      ".an-chat-history-rail__disclosure",
    );
    const glyph = () =>
      disclosure?.querySelector("svg")?.getAttribute("class") ?? "";

    expect(glyph()).toContain("tabler-icon-chevron-down");
    expect(glyph()).not.toContain("tabler-icon-dots");

    act(() => disclosure?.click());
    expect(glyph()).toContain("tabler-icon-chevron-up");
    expect(disclosure?.getAttribute("aria-expanded")).toBe("true");

    act(() => disclosure?.click());
    expect(glyph()).toContain("tabler-icon-chevron-down");
    expect(disclosure?.getAttribute("aria-expanded")).toBe("false");
  });

  it("does not reuse the row overflow glyph for the disclosure", () => {
    act(() => {
      root.render(
        <ChatHistoryRail
          items={makeItems(8)}
          onSelect={() => {}}
          onNewChat={() => {}}
          onDelete={() => {}}
          railLabels={railLabels}
        />,
      );
    });

    const rowMenuGlyph = container
      .querySelector(".an-chat-history-row__menu-trigger svg")
      ?.getAttribute("class");
    const disclosureGlyph = container
      .querySelector(".an-chat-history-rail__disclosure svg")
      ?.getAttribute("class");

    expect(rowMenuGlyph).toContain("tabler-icon-dots");
    expect(disclosureGlyph).not.toBe(rowMenuGlyph);
  });

  it("keeps the disclosure to the right of new chat and calls its handler", () => {
    const onNewChat = vi.fn();
    act(() => {
      root.render(
        <ChatHistoryRail
          items={makeItems(6)}
          onSelect={() => {}}
          onNewChat={onNewChat}
          railLabels={railLabels}
        />,
      );
    });

    const disclosure = container.querySelector<HTMLButtonElement>(
      ".an-chat-history-rail__disclosure",
    );
    const newChat = container.querySelector<HTMLButtonElement>(
      ".an-chat-history-rail__new-chat",
    );
    expect(newChat?.textContent).toBe("New chat");
    expect(newChat?.nextElementSibling).toBe(disclosure);
    expect(newChat?.parentElement?.lastElementChild).toBe(disclosure);

    act(() => newChat?.click());
    expect(onNewChat).toHaveBeenCalledOnce();
  });

  it("lets new chat fill the footer when there are no more chats", () => {
    act(() => {
      root.render(
        <ChatHistoryRail
          items={makeItems(3)}
          onSelect={() => {}}
          onNewChat={() => {}}
          railLabels={railLabels}
        />,
      );
    });

    expect(
      container.querySelector(".an-chat-history-rail__disclosure"),
    ).toBeNull();
    expect(
      container.querySelector(".an-chat-history-rail__new-chat"),
    ).not.toBeNull();
  });

  it("preserves list actions for progressively disclosed rows", () => {
    const onSelect = vi.fn();
    act(() => {
      root.render(
        <ChatHistoryRail
          items={makeItems(6)}
          onSelect={onSelect}
          onNewChat={() => {}}
          railLabels={railLabels}
        />,
      );
    });

    act(() => {
      container
        .querySelector<HTMLButtonElement>(".an-chat-history-rail__disclosure")
        ?.click();
    });
    const rows = container.querySelectorAll<HTMLButtonElement>(
      ".an-chat-history-row__button",
    );
    act(() => rows[5]?.click());
    expect(onSelect).toHaveBeenCalledWith("thread-6");
  });

  it("lets a design system replace the whole view without replacing its controller", () => {
    const onNewChat = vi.fn();
    const CustomActionButton = vi.fn(
      ({ children, onPress }: Parameters<typeof ActionButton>[0]) => (
        <button
          data-acme-action
          type="button"
          onClick={(event) => onPress?.(event)}
        >
          {children}
        </button>
      ),
    );
    const designSystem = defineDesignSystem({
      name: "Acme",
      components: { ActionButton: CustomActionButton },
    });

    act(() => {
      root.render(
        <ToolkitProvider designSystem={designSystem}>
          <ChatHistoryRail
            items={makeItems(20)}
            onSelect={() => {}}
            onNewChat={onNewChat}
            railLabels={railLabels}
            renderRail={({ controller }) => (
              <section data-acme-rail>
                <output>{controller.visibleItems.length}</output>
                <ActionButton onPress={controller.onNewChat}>
                  {controller.newChatLabel}
                </ActionButton>
                <ActionButton onPress={controller.toggleExpanded}>
                  {controller.disclosureLabel}
                </ActionButton>
              </section>
            )}
          />
        </ToolkitProvider>,
      );
    });

    const actions =
      container.querySelectorAll<HTMLButtonElement>("[data-acme-action]");
    expect(container.querySelector("[data-acme-rail]")).not.toBeNull();
    expect(container.querySelector("output")?.textContent).toBe("5");
    expect(actions[1]?.textContent).toBe("Show more chats");

    act(() => actions[1]?.click());
    expect(container.querySelector("output")?.textContent).toBe("15");
    expect(actions[1]?.textContent).toBe("Show fewer chats");

    act(() => actions[0]?.click());
    expect(onNewChat).toHaveBeenCalledOnce();
    expect(CustomActionButton).toHaveBeenCalled();
  });

  it("routes the default footer through the semantic action bridge", () => {
    const onNewChat = vi.fn();
    const CustomActionButton = vi.fn(
      ({ children, onPress }: Parameters<typeof ActionButton>[0]) => (
        <button
          data-semantic-action
          type="button"
          onClick={(event) => onPress?.(event)}
        >
          {children}
        </button>
      ),
    );
    const CustomIconButton = vi.fn(
      ({ icon, label, onPress }: Parameters<typeof IconButton>[0]) => (
        <button
          data-semantic-icon
          type="button"
          aria-label={label}
          onClick={(event) => onPress?.(event)}
        >
          {icon}
        </button>
      ),
    );
    const designSystem = defineDesignSystem({
      name: "Acme",
      components: {
        ActionButton: CustomActionButton,
        IconButton: CustomIconButton,
      },
    });

    act(() => {
      root.render(
        <ToolkitProvider designSystem={designSystem}>
          <ChatHistoryRail
            items={makeItems(6)}
            onSelect={() => {}}
            onNewChat={onNewChat}
            railLabels={railLabels}
          />
        </ToolkitProvider>,
      );
    });

    const newChat = container.querySelector<HTMLButtonElement>(
      "[data-semantic-action]",
    );
    const disclosure = container.querySelector<HTMLButtonElement>(
      "[data-semantic-icon]",
    );
    expect(newChat).not.toBeNull();
    expect(disclosure?.getAttribute("aria-label")).toBe("Show more chats");
    expect(CustomActionButton.mock.calls[0]?.[0]).toMatchObject({
      emphasis: "ghost",
      size: "compact",
      leadingIcon: expect.anything(),
    });
    expect(CustomIconButton.mock.calls[0]?.[0]).toMatchObject({
      size: "compact",
      "aria-expanded": false,
      label: "Show more chats",
    });

    act(() => newChat?.click());
    expect(onNewChat).toHaveBeenCalledOnce();
  });

  it("keeps native button semantics and focus in the default view", () => {
    const onNewChat = vi.fn();
    act(() => {
      root.render(
        <ChatHistoryRail
          items={makeItems(6)}
          onSelect={() => {}}
          onNewChat={onNewChat}
          railLabels={railLabels}
        />,
      );
    });

    const newChat = container.querySelector<HTMLButtonElement>(
      ".an-chat-history-rail__new-chat",
    );
    newChat?.focus();
    act(() => newChat?.click());

    expect(newChat?.type).toBe("button");
    expect(document.activeElement).toBe(newChat);
    expect(onNewChat).toHaveBeenCalledOnce();
  });

  it("renders the exported default view from the flat controller and listProps alone", () => {
    const onNewChat = vi.fn();
    act(() => {
      root.render(
        <ChatHistoryRail
          items={makeItems(6)}
          onSelect={() => {}}
          onNewChat={onNewChat}
          railLabels={railLabels}
          renderRail={({ controller, listProps }) => (
            <DefaultChatHistoryRailView
              controller={controller}
              listProps={listProps}
            />
          )}
        />,
      );
    });

    expect(container.querySelectorAll(".an-chat-history-row")).toHaveLength(5);
    act(() =>
      container
        .querySelector<HTMLButtonElement>(".an-chat-history-rail__new-chat")
        ?.click(),
    );
    expect(onNewChat).toHaveBeenCalledOnce();
  });

  it("falls back to the default rail when a product renderer fails", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    act(() => {
      root.render(
        <ChatHistoryRail
          items={makeItems(6)}
          onSelect={() => {}}
          onNewChat={() => {}}
          railLabels={railLabels}
          renderRail={() => {
            throw new Error("broken company rail");
          }}
        />,
      );
    });

    expect(
      container.querySelector(".an-chat-history-rail__new-chat"),
    ).not.toBeNull();
  });
});
