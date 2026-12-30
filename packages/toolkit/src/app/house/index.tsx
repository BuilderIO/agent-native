import { createContext, useContext, useEffect, type ReactNode } from "react";

import { useDesignSystem } from "../../design-system/context";
import type { HouseEmphasis, HousePart, HouseSurfaceKind } from "./taxonomy";

export {
  HOUSE_PARTS,
  type HouseEmphasis,
  type HousePart,
  type HouseSurfaceKind,
} from "./taxonomy";
export * from "./demo-mode";

export interface HousePartState {
  active?: boolean;
  status?: string;
  emphasis?: HouseEmphasis;
  surface?: HouseSurfaceKind;
}

interface HouseAppContextValue {
  appId: string;
  appTheme: string;
  enabled: boolean;
}

const defaultHouseApp: HouseAppContextValue = {
  appId: "",
  appTheme: "agent-native",
  enabled: false,
};

const HouseAppContext = createContext(defaultHouseApp);

export function useIsHouseSkin(): boolean {
  return useDesignSystem()?.name === "house";
}

export function HouseKitProvider({
  appId,
  appTheme = "agent-native",
  enabled = true,
  skinName = "house",
  documentSlot,
  children,
}: {
  appId: string;
  appTheme?: string;
  enabled?: boolean;
  /** Value written to `data-an-skin` on the document root while mounted. */
  skinName?: string;
  /** Rendered after the children by the outermost provider only. */
  documentSlot?: ReactNode;
  children: ReactNode;
}) {
  const designSystemName = useDesignSystem()?.name;
  const active = designSystemName === "house" && enabled;
  const ownsDocumentSkin = useContext(HouseAppContext) === defaultHouseApp;

  useEffect(() => {
    if (!ownsDocumentSkin) return;

    const html = document.documentElement;
    const attribute = "data-an-skin";
    const previous = html.getAttribute(attribute);
    html.setAttribute(attribute, skinName);

    return () => {
      if (previous === null) html.removeAttribute(attribute);
      else html.setAttribute(attribute, previous);
    };
  }, [ownsDocumentSkin, skinName]);

  return (
    <HouseAppContext.Provider value={{ appId, appTheme, enabled: active }}>
      {children}
      {ownsDocumentSkin ? documentSlot : null}
    </HouseAppContext.Provider>
  );
}

export function houseAppRootProps(
  appId: string,
  isHouse: boolean,
  appTheme = "agent-native",
): Record<string, string> {
  if (!isHouse || !appId) return {};
  return {
    "data-an-house-app": appId,
    "data-app-theme": appTheme,
  };
}

export function housePartProps(
  isHouse: boolean,
  part: HousePart,
  state?: HousePartState,
): Record<string, string> {
  if (!isHouse) return {};
  const attrs: Record<string, string> = {
    "data-an-part": part,
  };
  if (state?.active !== undefined) {
    attrs["data-an-active"] = state.active ? "true" : "false";
  }
  if (state?.status) {
    attrs["data-an-status"] = state.status;
  }
  if (state?.emphasis) {
    attrs["data-an-emphasis"] = state.emphasis;
  }
  if (state?.surface) {
    attrs["data-an-surface"] = state.surface;
  }
  return attrs;
}

export function housePortalSurfaceProps(
  appId: string,
  isHouse: boolean,
  surface: HouseSurfaceKind,
  appTheme = "agent-native",
): Record<string, string> {
  if (!isHouse || !appId) return {};
  return {
    "data-an-house-app": appId,
    "data-an-surface": surface,
    "data-app-theme": appTheme,
  };
}

export function useHouseAppRoot(
  appId?: string,
  appTheme?: string,
): Record<string, string> {
  const ctx = useContext(HouseAppContext);
  const designSystemHouse = useIsHouseSkin();
  const resolvedApp = appId ?? ctx.appId;
  const resolvedTheme = appTheme ?? (ctx.appTheme || "agent-native");
  const active = appId ? designSystemHouse : designSystemHouse && ctx.enabled;
  return houseAppRootProps(resolvedApp, active, resolvedTheme);
}

export function useHousePart(
  part: HousePart,
  state?: HousePartState,
): Record<string, string> {
  const designSystemHouse = useIsHouseSkin();
  const ctx = useContext(HouseAppContext);
  const active = ctx.appId
    ? designSystemHouse && ctx.enabled
    : designSystemHouse;
  return housePartProps(active, part, state);
}

export function useHousePortalSurface(
  surface: HouseSurfaceKind,
  appId?: string,
  appTheme?: string,
): Record<string, string> {
  const ctx = useContext(HouseAppContext);
  const designSystemHouse = useIsHouseSkin();
  const resolvedApp = appId ?? ctx.appId;
  const resolvedTheme = appTheme ?? (ctx.appTheme || "agent-native");
  const active = appId ? designSystemHouse : designSystemHouse && ctx.enabled;
  return housePortalSurfaceProps(resolvedApp, active, surface, resolvedTheme);
}

export function createHouseSkinHelper(
  appId: string,
  appTheme = "agent-native",
) {
  return {
    appId,
    useIsHouse(): boolean {
      return useIsHouseSkin();
    },
    useAppRoot(): Record<string, string> {
      return houseAppRootProps(appId, useIsHouseSkin(), appTheme);
    },
    usePart(part: HousePart, state?: HousePartState): Record<string, string> {
      return housePartProps(useIsHouseSkin(), part, state);
    },
    usePortalSurface(surface: HouseSurfaceKind): Record<string, string> {
      return housePortalSurfaceProps(
        appId,
        useIsHouseSkin(),
        surface,
        appTheme,
      );
    },
    partAttr(
      isHouse: boolean,
      part: HousePart,
      state?: HousePartState,
    ): Record<string, string> {
      return housePartProps(isHouse, part, state);
    },
  };
}
