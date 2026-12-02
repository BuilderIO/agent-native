// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, params?: { file?: string }) =>
    params?.file ? `${key}:${params.file}` : key,
}));

import type { InteractSourceFiles } from "../domains/use-interact-source-files";
import { CodePanel } from "./code-panel";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const ready: InteractSourceFiles = {
  status: "ready",
  truncated: false,
  failed: 0,
  files: [
    { path: "app/other.tsx", content: "other" },
    { path: "app/routes/home.tsx", content: "one\ntwo\nthree" },
  ],
};

let host: HTMLElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

async function render(
  state: InteractSourceFiles,
  anchor: { file: string; line: number; column: number } | null,
) {
  await act(async () =>
    root.render(
      <CodePanel
        state={state}
        anchor={anchor}
        onClose={vi.fn()}
        onRefresh={vi.fn()}
      />,
    ),
  );
}

describe("CodePanel", () => {
  it("opens at the anchored line of the loaded file", async () => {
    await render(ready, { file: "app/routes/home.tsx", line: 2, column: 1 });
    const lines = [...host.querySelectorAll("pre > div")];
    expect(lines.map((line) => line.textContent)).toEqual([
      "1one",
      "2two",
      "3three",
    ]);
    expect(lines[1]?.className).toContain("bg-accent");
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it("says so when the anchored file is not loaded on the page", async () => {
    await render(ready, { file: "app/routes/gone.tsx", line: 1, column: 1 });
    expect(host.textContent).toContain(
      "designEditor.codePanel.notLoaded:app/routes/gone.tsx",
    );
    expect(host.querySelector(".bg-accent")).toBeNull();
  });

  it("shows an error, not an empty list, when the files could not be read", async () => {
    await render({ status: "error", reason: "unreadable" }, null);
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(
      "designEditor.codePanel.unreadable",
    );
  });
});
