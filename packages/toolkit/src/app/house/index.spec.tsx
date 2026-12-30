import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { DesignSystemContext } from "../../design-system/context";
import { defineDesignSystem } from "../../design-system/definition";
import {
  createHouseSkinHelper,
  HOUSE_PARTS,
  HouseKitProvider,
  houseAppRootProps,
  housePartProps,
  useHouseAppRoot,
  useHousePart,
  useHousePortalSurface,
} from "./index";

function Probe({ appId }: { appId?: string }) {
  const root = useHouseAppRoot(appId);
  const part = useHousePart("board.card", { active: true, status: "open" });
  const portal = useHousePortalSurface("dialog", appId);
  return (
    <div {...root} data-testid="root">
      <div {...part} data-testid="card" />
      <div {...portal} data-testid="portal" />
    </div>
  );
}

describe("house-kit attributes", () => {
  it("emits canonical attributes only when design system is house", () => {
    const houseSystem = defineDesignSystem({ name: "house" });
    const markup = renderToStaticMarkup(
      <DesignSystemContext.Provider value={{ definition: houseSystem }}>
        <HouseKitProvider appId="tasks-2">
          <Probe appId="tasks-2" />
        </HouseKitProvider>
      </DesignSystemContext.Provider>,
    );
    expect(markup).toContain('data-an-house-app="tasks-2"');
    expect(markup).toContain('data-app-theme="agent-native"');
    expect(markup).toContain('data-an-part="board.card"');
    expect(markup).toContain('data-an-active="true"');
    expect(markup).toContain('data-an-status="open"');
    expect(markup).toContain('data-an-surface="dialog"');
  });

  it("inherits the app theme on roots and portals", () => {
    const definition = defineDesignSystem({ name: "house" });
    const markup = renderToStaticMarkup(
      <DesignSystemContext.Provider value={{ definition }}>
        <HouseKitProvider appId="brain-2" appTheme="brain">
          <Probe />
        </HouseKitProvider>
      </DesignSystemContext.Provider>,
    );
    expect(markup).toContain(
      'data-an-house-app="brain-2" data-app-theme="brain" data-testid="root"',
    );
    expect(markup).toContain(
      'data-an-surface="dialog" data-app-theme="brain" data-testid="portal"',
    );
  });

  it("emits empty attributes outside the house design system and when unmounted", () => {
    const plainSystem = defineDesignSystem({ name: "plain" });
    const plainMarkup = renderToStaticMarkup(
      <DesignSystemContext.Provider value={{ definition: plainSystem }}>
        <HouseKitProvider appId="tasks-2">
          <Probe appId="tasks-2" />
        </HouseKitProvider>
      </DesignSystemContext.Provider>,
    );
    expect(plainMarkup).not.toContain("data-an-house-app");
    expect(plainMarkup).not.toContain("data-an-part");
    expect(plainMarkup).not.toContain("data-app-theme");

    const unmountedMarkup = renderToStaticMarkup(<Probe appId="tasks-2" />);
    expect(unmountedMarkup).not.toContain("data-an-house-app");
    expect(unmountedMarkup).not.toContain("data-an-part");
  });

  it("provides bound helper factory and complete canonical taxonomy", () => {
    const helper = createHouseSkinHelper("decks-2");
    expect(helper.appId).toBe("decks-2");
    expect(helper.partAttr(false, "deck.card")).toEqual({});
    expect(helper.partAttr(true, "deck.card", { active: true })).toEqual({
      "data-an-part": "deck.card",
      "data-an-active": "true",
    });
    expect(houseAppRootProps("mail-2", false)).toEqual({});
    expect(housePartProps(true, "shell.canvas")).toEqual({
      "data-an-part": "shell.canvas",
    });
    expect(HOUSE_PARTS.length).toBeGreaterThan(40);
  });
});
