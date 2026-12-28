// @vitest-environment happy-dom

import { itemAt } from "@shared/item-at";
import { changeKey } from "@shared/pending-changes";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

import type { DesignFile } from "./types";
import {
  usePendingChanges,
  type PendingChangesState,
} from "./use-pending-changes";

const baseHtml =
  '<body><h1 data-agent-native-node-id="a" style="color: red">Hi</h1></body>';
const editedHtml = baseHtml.replace("red", "blue");
const anchor = { file: "src/Card.tsx", line: 1, column: 1 };
const baselines = {
  baselines: {
    f1: {
      html: baseHtml,
      capturedAt: new Date(Date.now() - 5000).toISOString(),
      elements: { a: { anchor } },
    },
  },
};

let builds: {
  statusByKey: Record<string, "unconfirmed">;
  running: boolean;
} = { statusByKey: {}, running: false };

vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: (name: string) => ({
    data:
      name === "read-build-batch"
        ? { running: builds.running }
        : name === "list-frame-changes"
          ? {
              changes: [],
              savedHashByFrame: {},
              statusByKey: builds.statusByKey,
            }
          : baselines,
    isPending: false,
    isError: false,
  }),
}));

const files = [{ id: "f1", fileType: "html" }] as DesignFile[];

async function mount(getScreenContent: () => string, apply = vi.fn()) {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  let latest: PendingChangesState | undefined;
  function Probe({ html }: { html: string }) {
    latest = usePendingChanges({
      designId: "d1",
      enabled: true,
      files,
      activeContent: html,
      getScreenContent,
      applyFileContentUpdate: apply,
    });
    return null;
  }
  const root = createRoot(document.createElement("div"));
  const render = (html: string) =>
    act(async () => root.render(<Probe html={html} />));
  return { render, state: () => latest, apply };
}

describe("usePendingChanges", () => {
  it("drops a change once undo restores the capture", async () => {
    let html = editedHtml;
    const view = await mount(() => html);
    await view.render(html);
    expect(view.state()?.changes).toHaveLength(1);
    expect(view.state()?.countsByFrame).toEqual({ f1: 1 });

    html = baseHtml;
    await view.render(html);
    expect(view.state()?.changes).toEqual([]);
    expect(view.state()?.countsByFrame).toEqual({ f1: 0 });
  });

  it("dismiss writes the restored frame back", async () => {
    const view = await mount(() => editedHtml);
    await view.render(editedHtml);
    const change = itemAt(view.state()?.changes ?? [], 0);
    if (!change) throw new Error("expected a pending change");
    expect(view.state()?.dismiss(change)).toBe(true);
    expect(view.apply).toHaveBeenCalledWith(
      "f1",
      expect.stringContaining("red"),
    );
  });

  it("keeps a running build's edits listed but not buildable", async () => {
    const view = await mount(() => editedHtml);
    await view.render(editedHtml);
    const change = itemAt(view.state()?.changes ?? [], 0);
    if (!change) throw new Error("expected a pending change");
    builds = {
      statusByKey: { [changeKey(change)]: "unconfirmed" },
      running: true,
    };
    await view.render(editedHtml + " ");
    expect(view.state()?.changes).toHaveLength(1);
    expect(view.state()?.buildableChanges).toEqual([]);

    builds = { ...builds, running: false };
    await view.render(editedHtml);
    expect(view.state()?.buildableChanges).toHaveLength(1);
  });
});
