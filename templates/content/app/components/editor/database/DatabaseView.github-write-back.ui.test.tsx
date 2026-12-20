// @vitest-environment happy-dom
import type { ContentDatabaseItem, DocumentSourceInfo } from "@shared/api";
import { act } from "react";
import { describe, expect, it, vi } from "vitest";

import { messagesByLocale } from "@/i18n-data";
import { byLabel, click, queryByLabel, renderUi } from "@/test-utils/render-ui";

vi.mock("@agent-native/core/client/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/i18n")>()),
  useT: () => (key: string, values?: Record<string, unknown>) => {
    const text = key
      .split(".")
      .reduce<unknown>(
        (node, part) => (node as Record<string, unknown>)[part],
        messagesByLocale["en-US"],
      ) as string;
    return text.replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
      String(values?.[name]),
    );
  },
}));
vi.mock("@/hooks/use-documents", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/use-documents")>()),
  useUpdateDocument: () => ({ mutateAsync: vi.fn() }),
}));

import { RowNameCell } from "./DatabaseView";

const pullRequest = {
  number: 12,
  url: "https://github.com/acme/handbook/pull/12",
};

function nameCell(githubWriteBack?: DocumentSourceInfo["githubWriteBack"]) {
  const onPreview = vi.fn();
  const item = {
    id: "item-1",
    databaseId: "database-1",
    document: {
      id: "page-1",
      title: "Launch plan",
      icon: null,
      source: {
        mode: "github",
        writeMode: "review",
        ...(githubWriteBack ? { githubWriteBack } : {}),
      },
    },
    properties: [],
  } as unknown as ContentDatabaseItem;
  const { container } = renderUi(
    <RowNameCell
      item={item}
      nesting={null}
      onSubItemsOpenChange={undefined}
      databaseDocumentId="collection-1"
      workspaceCatalog={false}
      canEdit
      startEditingTitle={false}
      wrapCells={false}
      rowDensity="default"
      onTitleEditStarted={() => {}}
      onPreview={onPreview}
    />,
  );
  return { container, onPreview };
}

describe("a table row's edits on GitHub", () => {
  it("links the pull request that carries them, apart from opening the row", async () => {
    const { container, onPreview } = nameCell({ pullRequest });
    const link = container.querySelector("a");
    if (!link) throw new Error("No pull request link");
    expect(link.textContent).toBe("In PR #12");
    expect(link.getAttribute("href")).toBe(pullRequest.url);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.closest("button")).toBeNull();

    act(() => {
      link.addEventListener("click", (event) => event.preventDefault(), {
        once: true,
      });
      link.click();
    });
    expect(onPreview).not.toHaveBeenCalled();

    await click(byLabel("Open Launch plan preview", container));
    expect(onPreview).toHaveBeenCalledTimes(1);
  });

  it.each([
    [
      "New edits waiting",
      { reason: "waiting", message: "The branch moved." },
      "New edits to this page are waiting to be sent to GitHub. The branch moved.",
    ],
    [
      "New edits not sent",
      { reason: "refused", message: "This column isn't text.", line: 4 },
      "New edits to this page can't be sent to GitHub. This column isn't text. See line 4 of the file.",
    ],
  ] as const)(
    "opens the reason behind “%s” from a button of its own",
    async (label, note, said) => {
      const { container, onPreview } = nameCell({ note });
      expect(container.querySelector("a")).toBeNull();
      const button = byLabel<HTMLButtonElement>(
        `${label}: Launch plan`,
        container,
      );
      expect(button.tagName).toBe("BUTTON");
      expect(button.textContent).toBe(label);
      expect(document.body.textContent).not.toContain(note.message);

      await click(button);
      expect(document.querySelector('[role="dialog"]')?.textContent).toBe(said);
      expect(onPreview).not.toHaveBeenCalled();
    },
  );

  it("keeps the pull request's link while newer edits wait", () => {
    const { container } = nameCell({
      pullRequest,
      note: { reason: "waiting", message: "The branch moved." },
    });
    expect(
      container.querySelector("[data-database-row-github]")?.textContent,
    ).toBe("In PR #12New edits waiting");
    expect(container.querySelector("a")?.textContent).toBe("In PR #12");
  });

  it("moves the labels under the title, uncut, when the column is narrow", () => {
    const { container } = nameCell({
      pullRequest,
      note: { reason: "waiting", message: "The branch moved." },
    });
    const title = byLabel("Open Launch plan preview", container);
    const status = container.querySelector("[data-database-row-github]");
    expect(status?.parentElement).toBe(title.parentElement);
    expect(title.parentElement?.className).toContain("flex-wrap");
    expect(title.className).toContain("basis-28");
    expect(status?.className).toContain("flex-wrap");
    expect(status?.className).not.toContain("shrink-0");
    expect(status?.querySelector(".truncate")).toBeNull();
  });

  it.each([
    ["nothing", undefined],
    ["an empty report", {}],
  ])("leaves the name as it was when the bot has %s", (_, writeBack) => {
    const { container } = nameCell(writeBack);
    expect(container.querySelector("[data-database-row-github]")).toBeNull();
    expect(container.textContent).toBe("Launch plan");
    expect(
      queryByLabel("Edit title for Launch plan", container),
    ).not.toBeNull();
  });
});
