import {
  NavigationMenu,
  NavigationMenuList,
} from "@agent-native/toolkit/ui/base-ui/navigation-menu";
// @vitest-environment happy-dom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DesignAccountMenu } from "./DesignAccountMenu";

const inNav = (children: ReactNode) => (
  <NavigationMenu>
    <NavigationMenuList>{children}</NavigationMenuList>
  </NavigationMenu>
);

const mocks = vi.hoisted(() => ({
  signOut: vi.fn(),
  navigate: vi.fn(),
  email: "ada@example.com" as string | null,
}));

vi.mock("@agent-native/core/client/app-config", () => ({
  commercialSurfacesHidden: () => true,
}));
vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: () => ({ data: undefined }),
  useAvatarUrl: () => undefined,
  useDemoModeStatus: () => ({ enabled: false }),
  useSession: () => ({
    session: mocks.email ? { email: mocks.email, name: "Ada" } : null,
  }),
}));
vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));
vi.mock("@agent-native/core/client/org", () => ({
  useOrg: () => ({ data: undefined, isLoading: false }),
}));
vi.mock("@agent-native/core/client/sign-out", () => ({
  signOut: mocks.signOut,
}));
vi.mock("@agent-native/core/client/use-chat-models", () => ({
  CHAT_MODEL_SELECTION_CHANGED_EVENT: "chat-model",
  chatModelSelectionStorageKey: () => "chat-model",
}));
vi.mock("@agent-native/core/demo/browser-state", () => ({
  setBrowserDemoModeEnabled: vi.fn(),
}));
vi.mock("@agent-native/core/navigation", () => ({
  buildSettingsRoute: (page: string) => `/settings/${page}`,
}));
vi.mock("react-router", () => ({ useNavigate: () => mocks.navigate }));

let host: HTMLElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  mocks.signOut.mockReset();
  mocks.navigate.mockReset();
  mocks.email = "ada@example.com";
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

async function openMenu() {
  await act(async () => root.render(inNav(<DesignAccountMenu />)));
  await act(async () => host.querySelector("button")?.click());
}
const item = (label: string) =>
  [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
    (candidate) => candidate.textContent.includes(label),
  );

describe("DesignAccountMenu", () => {
  it("shows the signed-in user on the trigger", async () => {
    await act(async () => root.render(inNav(<DesignAccountMenu />)));
    expect(host.querySelector("button")?.textContent).toContain("Ada");
  });

  it("opens a text-only account menu headed by the email", async () => {
    await openMenu();
    expect(document.body.textContent).toContain("navigation.signedInAs");
    expect(document.body.textContent).toContain("ada@example.com");
    expect(document.querySelector('[role="menuitem"] svg')).toBeNull();
  });

  it("holds no organization items", async () => {
    await openMenu();
    expect(document.querySelectorAll('[role="menuitemradio"]').length).toBe(0);
    expect(item("navigation.inviteMembers")).toBeUndefined();
    expect(item("agentChat.accountMenu.createOrganization")).toBeUndefined();
    expect(item("agentChat.accountMenu.usage")).toBeUndefined();
  });

  it("opens Settings through the shared settings route", async () => {
    await openMenu();
    await act(async () => item("agentChat.common.settings")?.click());
    expect(mocks.navigate).toHaveBeenCalledWith("/settings/account");
  });

  it("signs out", async () => {
    mocks.signOut.mockResolvedValue(undefined);
    await openMenu();
    await act(async () => item("agentChat.auth.logOut")?.click());
    expect(mocks.signOut).toHaveBeenCalledTimes(1);
  });

  it("renders the fallback without a signed-in user", async () => {
    mocks.email = null;
    await act(async () =>
      root.render(inNav(<DesignAccountMenu fallback={<span>brand</span>} />)),
    );
    expect(host.textContent).toBe("brand");
  });
});
