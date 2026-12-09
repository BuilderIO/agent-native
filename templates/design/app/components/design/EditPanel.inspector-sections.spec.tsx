// @vitest-environment happy-dom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EditPanel } from "./EditPanel";
import type { ElementInfo } from "./types";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@agent-native/toolkit/ui/base-ui/toast", async () => {
  const { sonnerShapedToast } =
    await import("@/test-support/sonner-shaped-toast");
  const recorded = (() => ({
    toast: { error: vi.fn(), success: vi.fn() },
  }))();
  return { toast: sonnerShapedToast(recorded.toast) };
});

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

function layer(overrides: Partial<ElementInfo>): ElementInfo {
  return {
    tagName: "DIV",
    classes: [],
    computedStyles: {
      position: "absolute",
      left: "40px",
      top: "60px",
      width: "120px",
      height: "80px",
      backgroundColor: "rgb(217, 217, 217)",
    },
    boundingRect: { x: 40, y: 60, width: 120, height: 80 },
    parentBoundingRect: { x: 0, y: 0, width: 800, height: 600 },
    isFlexChild: false,
    isFlexContainer: false,
    childElementCount: 0,
    sourceId: "layer-1",
    ...overrides,
  };
}

const RECT = layer({ primitiveKind: "rectangle" });
const TEXT = layer({
  tagName: "P",
  primitiveKind: "text",
  hasOwnText: true,
  textContent: "Hello",
  computedStyles: {
    position: "absolute",
    left: "40px",
    top: "60px",
    width: "74.5px",
    height: "19.2px",
    color: "rgb(0, 0, 0)",
    fontSize: "16px",
  },
  boundingRect: { x: 40, y: 60, width: 74.5, height: 19.2 },
});
const LINE = layer({
  tagName: "svg",
  primitiveKind: "line",
  htmlContent: '<path d="M 0 40 L 300 0" fill="none" stroke="#000000"></path>',
  computedStyles: {
    position: "absolute",
    left: "40px",
    top: "60px",
    width: "300px",
    height: "40px",
  },
  boundingRect: { x: 40, y: 60, width: 300, height: 40 },
});
const GROUP = layer({ isGroup: true, childElementCount: 2 });

function renderLayer(element: ElementInfo, selectedElements?: ElementInfo[]) {
  act(() =>
    root.render(
      <QueryClientProvider client={new QueryClient()}>
        <EditPanel
          selectedElement={element}
          selectedElements={selectedElements}
          viewMode="overview"
          mode="edit"
          onStyleChange={vi.fn()}
          onStylesChange={vi.fn()}
          onExport={vi.fn()}
        />
      </QueryClientProvider>,
    ),
  );
}

function sectionTitles(): string[] {
  return Array.from(
    container.querySelectorAll(".inspector-section-header h3"),
  ).map((heading) => heading.textContent ?? "");
}

function heading(title: string): HTMLElement | null {
  return (
    Array.from(container.querySelectorAll<HTMLElement>("h3")).find(
      (candidate) => candidate.textContent === title,
    ) ?? null
  );
}

function section(title: string): HTMLElement | null {
  return heading(title)?.closest<HTMLElement>("section") ?? null;
}

function input(label: string): HTMLInputElement | null {
  return container.querySelector<HTMLInputElement>(
    `input[aria-label="${label}"]`,
  );
}

function headerTitle(): string {
  return (
    container.querySelector("[data-design-inspector-header]")?.textContent ?? ""
  );
}

describe("inspector header", () => {
  it("names layers by their layer type", () => {
    renderLayer(RECT);
    expect(headerTitle()).toContain("Rectangle");
    renderLayer(LINE);
    expect(headerTitle()).toContain("Line");
  });

  it("shows no route on a static screen", () => {
    act(() =>
      root.render(
        <EditPanel
          selectedElement={null}
          selectedScreenGeometry={{
            id: "screen-1",
            title: "Home",
            x: 0,
            y: 0,
            width: 800,
            height: 600,
          }}
          selectedScreenRoute="/"
          selectedScreenSource={{ sourceType: "static" }}
          viewMode="overview"
          mode="edit"
          onStyleChange={vi.fn()}
        />,
      ),
    );
    expect(headerTitle()).toBe("Home");
  });

  it("shows the route of a URL screen", () => {
    act(() =>
      root.render(
        <EditPanel
          selectedElement={null}
          selectedScreenGeometry={{
            id: "screen-1",
            title: "Pricing",
            x: 0,
            y: 0,
            width: 800,
            height: 600,
          }}
          selectedScreenRoute="/pricing"
          selectedScreenSource={{
            sourceType: "url",
            url: "http://localhost:3000/pricing",
          }}
          viewMode="overview"
          mode="edit"
          onStyleChange={vi.fn()}
        />,
      ),
    );
    expect(headerTitle()).toContain("/pricing");
  });
});

describe("sections that apply to the layer", () => {
  it("gives a leaf rectangle Layout sizing without Auto layout or Margin", () => {
    renderLayer(RECT);
    const titles = sectionTitles();
    expect(titles).toContain("editPanel.sections.layout");
    expect(titles).not.toContain("editPanel.sections.autoLayout");
    expect(
      container.querySelector('input[aria-label^="editPanel.labels.margin"]'),
    ).toBeNull();
  });

  // oracle-change(templates/design/app/components/design/EditPanel.inspector-sections.spec.tsx): the Interaction state picker now shows only on interactive layers, so a plain rectangle has none and a button keeps it below Layout.
  it("shows no Interaction state picker for a plain layer", () => {
    renderLayer(RECT);
    expect(
      container.querySelector(
        'button[aria-label="editPanel.interactionStates.selectorLabel"]',
      ),
    ).toBeNull();
  });

  it("keeps the Interaction state picker out of the top slot for an interactive layer with no states", () => {
    renderLayer(layer({ tagName: "BUTTON", primitiveKind: "rectangle" }));
    const picker = container.querySelector(
      'button[aria-label="editPanel.interactionStates.selectorLabel"]',
    );
    const layout = heading("editPanel.sections.layout");
    expect(picker).not.toBeNull();
    expect(layout).not.toBeNull();
    expect(
      layout!.compareDocumentPosition(picker!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("disables Corner radius on text without a box", () => {
    renderLayer(TEXT);
    // oracle-change: a layer without a box keeps Corner radius in its grid, disabled
    expect(input("editPanel.labels.cornerRadius")?.disabled).toBe(true);
    expect(input("editPanel.labels.opacity")).not.toBeNull();
  });

  it("shows a line's Length and Rotation, with no Fill and a disabled Corner radius", () => {
    renderLayer(LINE);
    expect(sectionTitles()).not.toContain("editPanel.sections.fill");
    // oracle-change: a layer without a box keeps Corner radius in its grid, disabled
    expect(input("editPanel.labels.cornerRadius")?.disabled).toBe(true);
    expect(input("W size in pixels")).toBeNull();
    expect(input("editPanel.labels.length")?.value).toBe("303");
    expect(input("editPanel.labels.rotation")?.value).toBe("7.6°");
  });

  it("gives a group no Fill or Stroke, and a disabled Corner radius", () => {
    renderLayer(GROUP);
    expect(headerTitle()).toContain("Group");
    expect(sectionTitles()).not.toContain("editPanel.sections.fill");
    expect(sectionTitles()).not.toContain("editPanel.sections.stroke");
    expect(sectionTitles()).not.toContain("editPanel.sections.border");
    expect(sectionTitles()).not.toContain("editPanel.sections.outline");
    // oracle-change: a layer without a box keeps Corner radius in its grid, disabled
    expect(input("editPanel.labels.cornerRadius")?.disabled).toBe(true);
    expect(input("editPanel.labels.opacity")).not.toBeNull();
  });

  it("keeps Border, Outline and Corner radius for several selected boxes", () => {
    renderLayer(RECT, [
      RECT,
      layer({ primitiveKind: "rectangle", sourceId: "layer-2" }),
    ]);
    expect(sectionTitles()).toContain("editPanel.sections.border");
    expect(sectionTitles()).toContain("editPanel.sections.outline");
    expect(input("editPanel.labels.cornerRadius")).not.toBeNull();
  });
});

describe("no dead or duplicate chrome", () => {
  it("drops unbuilt Styles and stroke controls", () => {
    renderLayer(
      layer({
        computedStyles: {
          ...RECT.computedStyles,
          borderWidth: "1px",
          borderStyle: "solid",
          borderColor: "rgb(0, 0, 0)",
        },
        primitiveKind: "rectangle",
      }),
    );
    expect(
      container.querySelector(
        '[aria-label="editPanel.labels.stylesComingSoon"]',
      ),
    ).toBeNull();
    expect(container.innerHTML).not.toContain("Coming soon");
  });

  it("lists Effects types as text-only menu items", () => {
    renderLayer(RECT);
    const add = container.querySelector<HTMLButtonElement>(
      'button[aria-label="editPanel.labels.addEffect"]',
    );
    expect(add).not.toBeNull();
    act(() => add?.click());
    const items = Array.from(document.querySelectorAll('[role="menuitem"]'));
    expect(items.map((item) => item.textContent)).toContain(
      "editPanel.labels.dropShadow",
    );
    expect(items.some((item) => item.querySelector("svg"))).toBe(false);
  });

  it("does not repeat the Export title inside the Export section", () => {
    renderLayer(RECT);
    const exportSection = section("editPanel.sections.export");
    expect(exportSection).not.toBeNull();
    const labels = Array.from(
      exportSection?.querySelectorAll("span.type-body-small") ?? [],
    ).map((node) => node.textContent);
    expect(labels).not.toContain("Export");
    expect(
      exportSection?.querySelector(
        '.inspector-section-header button[aria-label="editPanel.export.addExport"]',
      ),
    ).not.toBeNull();
  });

  it("gives a selected layer no export target until one is added", () => {
    renderLayer(RECT);
    const exportSection = section("editPanel.sections.export");
    expect(
      exportSection?.querySelector('[aria-label^="Remove export"]'),
    ).toBeNull();
    expect(exportSection?.querySelector('[aria-label^="Export "]')).toBeNull();
    expect(exportSection?.textContent).not.toContain("Preview");
    act(() => {
      exportSection
        ?.querySelector<HTMLButtonElement>(
          'button[aria-label="editPanel.export.addExport"]',
        )
        ?.click();
    });
    expect(
      section("editPanel.sections.export")?.querySelectorAll(
        '[aria-label^="editPanel.export.removeExport"]',
      ),
    ).toHaveLength(1);
  });

  it("gives a multi-selection no export target until one is added", () => {
    renderLayer(RECT, [RECT, TEXT]);
    const exportSection = section("editPanel.sections.export");
    expect(
      exportSection?.querySelector('[aria-label^="editPanel.export"]'),
    ).not.toBeNull();
    expect(
      exportSection?.querySelector(
        '[aria-label^="editPanel.export.removeExport"]',
      ),
    ).toBeNull();
  });
});

describe("bare-number values", () => {
  it("shows pixel fields as bare whole numbers and rotation in degrees", () => {
    renderLayer(TEXT);
    expect(input("X-position")?.value).toBe("40");
    expect(input("editPanel.labels.rotation")?.value).toBe("0°");
    expect(input("W size in pixels")?.value ?? headerTitle()).not.toContain(
      ".",
    );
  });
});

describe("tweaks section", () => {
  const WAVE_SPEED = {
    id: "wave-speed",
    label: "Wave speed",
    type: "slider" as const,
    min: 0,
    max: 4,
    step: 0.1,
    defaultValue: 1,
    cssVar: "--wave-speed",
    scope: { screenId: "home", nodeId: "wave" },
  };
  const FILES = [
    {
      id: "home",
      content:
        '<section data-agent-native-node-id="hero"><canvas data-agent-native-node-id="wave"></canvas><h1 data-agent-native-node-id="layer-1">Hi</h1></section>',
    },
  ];

  function renderWithTweaks(element: ElementInfo | null) {
    act(() =>
      root.render(
        <QueryClientProvider client={new QueryClient()}>
          <EditPanel
            selectedElement={element}
            selectedScreenGeometry={{
              id: "home",
              title: "Home",
              x: 0,
              y: 0,
              width: 800,
              height: 600,
            }}
            fileId="home"
            files={FILES}
            tweaks={[WAVE_SPEED]}
            tweakValues={{ "wave-speed": 2 }}
            onTweakChange={vi.fn()}
            viewMode="overview"
            mode="edit"
            onStyleChange={vi.fn()}
            onStylesChange={vi.fn()}
          />
        </QueryClientProvider>,
      ),
    );
  }

  it("lists the knobs of the selected screen's effect, already open", () => {
    renderWithTweaks(null);
    const tweaks = section("designEditor.tweaks");
    expect(tweaks?.textContent).toContain("Wave speed");
  });

  it("shows the knobs on the effect's parent but not its sibling", () => {
    renderWithTweaks(layer({ sourceId: "hero" }));
    expect(section("designEditor.tweaks")).not.toBeNull();
    renderWithTweaks(layer({ sourceId: "layer-1" }));
    expect(section("designEditor.tweaks")).toBeNull();
  });
});
