// @vitest-environment happy-dom

import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { revealInspectorCodeSection } from "@/pages/design-editor/effects/selection-source-chip";

const queries = vi.hoisted(() => ({
  read: vi.fn(),
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, options?: Record<string, unknown>) =>
    options ? `${key}|${Object.values(options).join("|")}` : key,
}));
vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: (_name: string, args: { path?: string }) =>
    queries.read(args),
}));

const {
  CodeSection,
  matchSourcePath,
  snippetLines,
  sourceChipLabel,
  INSPECTOR_CODE_SECTION_ATTRIBUTE,
} = await import("./code-section");

const unmounts: Array<() => Promise<void>> = [];
afterEach(async () => {
  for (const unmount of unmounts.splice(0).reverse()) await unmount();
  queries.read.mockReset();
});

async function mount(node: ReactNode) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => root.render(node));
  unmounts.push(() =>
    act(async () => root.unmount()).then(() => host.remove()),
  );
  return host;
}

const FILE = [
  "export default function Index() {",
  "  return (",
  '    <h1 className="p-h1">',
  "      The app framework",
  "    </h1>",
].join("\n");

describe("code section helpers", () => {
  it("finds the app file an anchor names, absolute or relative", () => {
    const paths = ["app/routes/_index.tsx", "app/root.tsx"];
    expect(matchSourcePath(paths, "app/routes/_index.tsx")).toBe(
      "app/routes/_index.tsx",
    );
    expect(matchSourcePath(paths, "/workspace/app/routes/_index.tsx")).toBe(
      "app/routes/_index.tsx",
    );
    expect(matchSourcePath(paths, "./app/root.tsx")).toBe("app/root.tsx");
    expect(matchSourcePath(paths, "app/other.tsx")).toBeNull();
  });

  it("cuts one line around the anchor, inside the file", () => {
    expect(snippetLines(FILE, 3).map((line) => line.number)).toEqual([2, 3, 4]);
    expect(snippetLines(FILE, 1).map((line) => line.number)).toEqual([1, 2]);
  });

  it("labels the chip with the file name and line", () => {
    expect(
      sourceChipLabel({ file: "app/routes/_index.tsx", line: 16, column: 3 }),
    ).toBe("_index.tsx:16");
  });
});

describe("CodeSection", () => {
  it("heads with Code and where it comes from, highlights the line, and opens Developer", async () => {
    queries.read.mockImplementation((args: { path?: string }) =>
      args.path
        ? {
            data: {
              files: [],
              skipped: [],
              file: { path: args.path, content: FILE },
            },
            isPending: false,
            isError: false,
          }
        : {
            data: {
              files: [{ path: "app/routes/_index.tsx", size: 1 }],
              skipped: [],
            },
            isPending: false,
            isError: false,
          },
    );
    const host = await mount(
      <CodeSection
        designId="design-1"
        anchor={{ file: "/app/app/routes/_index.tsx", line: 3, column: 5 }}
      />,
    );
    const section = host.querySelector(`[${INSPECTOR_CODE_SECTION_ATTRIBUTE}]`);
    expect(section?.textContent).toContain("designEditor.codeSection.title");
    expect(section?.textContent).toContain(
      "designEditor.codeSection.from|_index.tsx",
    );
    const highlighted = Array.from(
      host.querySelectorAll("[data-inspector-code-snippet] > div"),
    ).find((line) => line.className.includes("bg-fill-brand-subtle"));
    expect(highlighted?.textContent).toContain('<h1 className="p-h1">');

    await act(async () => revealInspectorCodeSection(host));
    expect(host.textContent).toContain("app/routes/_index.tsx:3");
    const full = host.querySelector("[data-inspector-code-full]");
    expect(full?.textContent).toContain(
      "designEditor.codeSection.viewFullCode",
    );
    expect(full?.textContent).toContain("designEditor.codeSection.fullCode");
    expect(full?.hasAttribute("disabled")).toBe(false);
  });

  it("says so when the anchor's file is not in the app's code", async () => {
    queries.read.mockReturnValue({
      data: { files: [{ path: "app/root.tsx", size: 1 }] },
      isPending: false,
      isError: false,
    });
    const host = await mount(
      <CodeSection
        designId="design-1"
        anchor={{ file: "src/Missing.tsx", line: 1, column: 1 }}
      />,
    );
    expect(host.textContent).toContain(
      "designEditor.codeSection.notInCode|src/Missing.tsx",
    );
  });
});
