import { describe, expect, it } from "vitest";

import {
  agentPanelAvailable,
  DEFAULT_DESIGN_LEFT_PANEL,
  isLeftPanelTab,
  leftPanelTabs,
  nextDesignLeftPanel,
  showsLeftPanelTabs,
  visibleLeftPanel,
} from "./left-panel-tabs";
import { normalizeDesignLeftPanel } from "./tool-state";

describe("left panel tabs", () => {
  it("opens Design on the File tab and Interact on the chat", () => {
    expect(DEFAULT_DESIGN_LEFT_PANEL).toBe("file");
    expect(visibleLeftPanel("edit", DEFAULT_DESIGN_LEFT_PANEL)).toBe("file");
    expect(visibleLeftPanel("interact", DEFAULT_DESIGN_LEFT_PANEL)).toBe(
      "agent",
    );
  });

  it("shows File in Interact when the viewer has no agent chat", () => {
    expect(visibleLeftPanel("interact", "library", false)).toBe("file");
    expect(visibleLeftPanel("edit", "library", false)).toBe("library");
    expect(
      agentPanelAvailable({
        hostEmbeddedEditor: false,
        isVisualEditSurface: false,
        canChatWithAgent: false,
      }),
    ).toBe(false);
    expect(
      agentPanelAvailable({
        hostEmbeddedEditor: false,
        isVisualEditSurface: false,
        canChatWithAgent: true,
      }),
    ).toBe(true);
  });

  it("shows the tab row in Design and comment mode, not in Interact", () => {
    expect(showsLeftPanelTabs("edit")).toBe(true);
    expect(showsLeftPanelTabs("comment")).toBe(true);
    expect(showsLeftPanelTabs("interact")).toBe(false);
  });

  it("keeps Design's tab across a trip to Interact", () => {
    expect(nextDesignLeftPanel("interact", "library", "agent")).toBe("library");
    expect(visibleLeftPanel("edit", "library")).toBe("library");
  });

  it("lets a request made in Interact set the tab Design returns to", () => {
    expect(nextDesignLeftPanel("interact", "agent", "file")).toBe("file");
    expect(nextDesignLeftPanel("edit", "file", "agent")).toBe("agent");
  });

  it("drops the Agent tab when a host chat owns the pane", () => {
    expect(leftPanelTabs(false)).toEqual(["agent", "file", "library"]);
    expect(leftPanelTabs(true)).toEqual(["file", "library"]);
    expect(visibleLeftPanel("edit", "agent", true, true)).toBe("file");
    expect(visibleLeftPanel("interact", "library", true, true)).toBe("file");
    expect(visibleLeftPanel("edit", "library", true, true)).toBe("library");
    expect(nextDesignLeftPanel("edit", "file", "agent", true)).toBe("file");
    expect(nextDesignLeftPanel("edit", "file", "library", true)).toBe(
      "library",
    );
  });

  it("accepts only the three tab ids from the tab row", () => {
    expect(isLeftPanelTab("agent")).toBe(true);
    expect(isLeftPanelTab("file")).toBe(true);
    expect(isLeftPanelTab("library")).toBe(true);
    expect(isLeftPanelTab("tokens")).toBe(false);
    expect(isLeftPanelTab("threads")).toBe(false);
  });

  it("reads the old tokens id as the Library tab", () => {
    expect(normalizeDesignLeftPanel("tokens")).toBe("library");
    expect(normalizeDesignLeftPanel("library")).toBe("library");
  });
});
