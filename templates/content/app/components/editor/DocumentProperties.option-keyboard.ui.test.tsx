// @vitest-environment happy-dom

import type { DocumentProperty } from "@shared/api";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  click,
  nextFrame,
  press,
  renderUi,
  typeInto,
} from "@/test-utils/render-ui";

import {
  endCellEditIntent,
  startCellEditIntent,
} from "./database/cell-edit-intent";

const lab = vi.hoisted(() => ({ enabled: true }));

const setPropertyMutation = vi.hoisted(() => ({
  mutateAsync: vi.fn(async () => ({})),
  isPending: false,
}));

vi.mock("@agent-native/core/client/labs", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/labs")>()),
  useLabState: () => ({ enabled: lab.enabled }),
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, options?: Record<string, unknown>) => {
    if (key === "editor.properties.editProperty") {
      return `Edit ${String(options?.name)}`;
    }
    if (key === "editor.properties.searchPropertyOptions") {
      return `Search ${String(options?.name)}`;
    }
    return key;
  },
}));

vi.mock("@/hooks/use-document-properties", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/use-document-properties")>()),
  useSetDocumentProperty: () => setPropertyMutation,
}));

import { PropertyValuePopover } from "./DocumentProperties";

const status: DocumentProperty = {
  definition: {
    id: "status",
    databaseId: "database",
    name: "Status",
    type: "status",
    visibility: "always_show",
    options: {
      options: [
        { id: "todo", name: "Todo", color: "gray" },
        { id: "needs-review", name: "Needs review", color: "orange" },
        { id: "done", name: "Done", color: "green" },
      ],
    },
    position: 0,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  value: "todo",
  editable: true,
};

async function openList() {
  renderUi(
    <PropertyValuePopover
      property={status}
      documentId="row"
      databaseDocumentId="database-document"
      portalled={false}
    >
      Todo
    </PropertyValuePopover>,
  );
  const trigger = document.querySelector<HTMLButtonElement>(
    'button[aria-label="Edit Status"]',
  );
  if (!trigger) throw new Error("No Status trigger");
  await click(trigger);
  await nextFrame();
  const search = document.querySelector<HTMLInputElement>(
    'input[aria-label="Search Status"]',
  );
  if (!search) throw new Error("No option search");
  return search;
}

function optionNames() {
  return Array.from(
    document.querySelectorAll<HTMLButtonElement>("button:not([aria-label])"),
  )
    .map((button) => button.textContent.trim())
    .filter((name) => ["Todo", "Needs review", "Done"].includes(name));
}

function highlighted() {
  return (
    document.querySelector("[data-option-highlighted]")?.textContent.trim() ??
    null
  );
}

describe("option lists with keyboard editing on", () => {
  beforeEach(() => {
    lab.enabled = true;
    setPropertyMutation.mutateAsync.mockClear();
    endCellEditIntent();
  });

  afterEach(() => {
    endCellEditIntent();
  });

  it("keeps the current value when Enter is pressed on a just-opened list", async () => {
    const search = await openList();

    await press(search, "Enter");

    expect(setPropertyMutation.mutateAsync).not.toHaveBeenCalled();
  });

  it("puts choices that start with the typed text first", async () => {
    const search = await openList();

    await typeInto(search, "d");

    expect(optionNames()).toEqual(["Done", "Todo", "Needs review"]);
    expect(highlighted()).toBe("Done");
    await press(search, "Enter");
    expect(setPropertyMutation.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ propertyId: "status", value: "done" }),
    );
  });

  it("moves through the choices with Up and Down", async () => {
    const search = await openList();

    await press(search, "ArrowDown");
    expect(highlighted()).toBe("Todo");
    await press(search, "ArrowDown");
    await press(search, "ArrowDown");
    await press(search, "ArrowDown");
    expect(highlighted()).toBe("Done");
    await press(search, "ArrowUp");
    expect(highlighted()).toBe("Needs review");

    await press(search, "Enter");
    expect(setPropertyMutation.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ value: "needs-review" }),
    );
  });

  it("starts with the text typed on the table cell", async () => {
    startCellEditIntent("row", "status", "d");

    const search = await openList();

    expect(search.value).toBe("d");
    expect(search.selectionStart).toBe(1);
    expect(highlighted()).toBe("Done");
  });
});

describe("option lists with keyboard editing off", () => {
  beforeEach(() => {
    lab.enabled = false;
    setPropertyMutation.mutateAsync.mockClear();
  });

  it("still picks the first choice on Enter, as before", async () => {
    const search = await openList();

    await press(search, "Enter");

    expect(setPropertyMutation.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ value: "todo" }),
    );
    expect(highlighted()).toBeNull();
  });
});
