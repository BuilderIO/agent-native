import {
  AgentNativeI18nProvider,
  createAgentNativeI18nCatalog,
} from "@agent-native/core/client/i18n";
import { DesignPropertyInspector } from "@agent-native/toolkit/ui/base-ui/design-property-inspector";
import { TooltipProvider } from "@agent-native/toolkit/ui/base-ui/tooltip";
import { useState } from "react";

import { LayoutSection } from "../app/components/design/edit-panel/layout-section";
import type { ElementInfo } from "../app/components/design/types";
import messages from "../app/i18n/en-US";
import { checkInspectorGrid } from "./inspector-geometry";

const catalog = createAgentNativeI18nCatalog({
  messages,
  localeLoaders: {},
  supportedLocales: ["en-US"],
});

/** The Design editor’s Position and Layout sections with all four size constraints active. */
function StudioInspector({ width }: { width: number }) {
  const [styles, setStyles] = useState<Record<string, string>>({
    position: "absolute",
    left: "128px",
    top: "64px",
    display: "flex",
    flexDirection: "column",
    width: "320px",
    height: "220px",
    minWidth: "200px",
    maxWidth: "1440px",
    minHeight: "100px",
    maxHeight: "1080px",
    gap: "8px",
    padding: "16px",
    paddingTop: "16px",
    paddingBottom: "16px",
    paddingRight: "16px",
    paddingLeft: "16px",
  });
  const element: ElementInfo = {
    tagName: "section",
    selector: "#card",
    sourceId: "card",
    classes: [],
    computedStyles: styles,
    inlineStyles: styles,
    boundingRect: { x: 128, y: 64, width: 320, height: 220 },
    parentIsDocumentRoot: true,
    isFlexChild: false,
    isFlexContainer: true,
    childElementCount: 1,
  };
  const apply = (patch: Record<string, string>) =>
    setStyles((current) => ({ ...current, ...patch }));
  return (
    <AgentNativeI18nProvider
      catalog={catalog}
      persistPreference={false}
      initialLocale="en-US"
    >
      <TooltipProvider>
        <DesignPropertyInspector
          aria-label="Studio inspector"
          style={{ width }}
        >
          <LayoutSection
            element={element}
            selectionCount={1}
            onStyleChange={(key, value) => apply({ [key]: value })}
            onStylesChange={apply}
          />
        </DesignPropertyInspector>
      </TooltipProvider>
    </AgentNativeI18nProvider>
  );
}

export default {
  title: "Patterns/Studio Inspector",
  parameters: { layout: "fullscreen", stage: "editor" },
  globals: { theme: "design" },
  component: StudioInspector,
  play: async ({
    canvasElement,
    args,
  }: {
    canvasElement: HTMLElement;
    args: { width: number };
  }) => {
    await document.fonts.ready;
    const panel = canvasElement.querySelector(".design-property-inspector");
    if (!panel) throw new Error("Missing Studio inspector");
    checkInspectorGrid(panel, args.width);
  },
};

export const Default = { args: { width: 280 } };
export const Compact = { args: { width: 240 } };
export const Wide = { args: { width: 320 } };
