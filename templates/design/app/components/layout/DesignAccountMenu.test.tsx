import {
  NavigationMenu,
  NavigationMenuList,
} from "@agent-native/toolkit/ui/base-ui/navigation-menu";
// @vitest-environment happy-dom
// oracle-change: the account menu lists the user's organizations with the active one checked, plus Create organization, because the Base UI sidebar left no way to switch organizations; Invite members and Usage stay out
// oracle-change: Settings drops its ⌘, hint because no handler listens for that shortcut
// oracle-change: the organization list has no visible heading; the group carries the name for assistive tech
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
  email: "ada@example.com" as string | null,
  navigate: vi.fn(),
  switchMutate: vi.fn(),
  switchOptions: undefined as
    | { onPersisted?: (orgId: string | null) => void }
    | undefined,
  org: undefined as
    | {
        orgId: string | null;
        orgs: { orgId: string; orgName: string }[];
        access?: {
          orgCreation: "open" | "closed" | "restricted";
          canCreateOrg?: boolean;
        };
      }
    | undefined,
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
  useOrg: () => ({ data: mocks.org, isLoading: false }),
  useSwitchOrg: (options: { onPersisted?: (orgId: string | null) => void }) => {
    mocks.switchOptions = options;
    return {
      mutate: mocks.switchMutate,
      isPending: false,
      variables: undefined,
    };
  },
  useCreateOrg: () => ({
    mutate: vi.fn(),
    reset: vi.fn(),
    isPending: false,
    error: null,
  }),
}));
vi.mock("@agent-native/core/client/sign-out", () => ({
  signOut: mocks.signOut,
}));
vi.mock("@agent-native/core/navigation", () => ({
  buildSettingsRoute: (page: string) => `/settings/${page}`,
}));
vi.mock("react-router", () => ({ useNavigate: () => mocks.navigate }));
vi.mock("@agent-native/core/client/use-chat-models", () => ({
  CHAT_MODEL_SELECTION_CHANGED_EVENT: "chat-model",
  chatModelSelectionStorageKey: () => "chat-model",
}));
vi.mock("@agent-native/core/demo/browser-state", () => ({
  setBrowserDemoModeEnabled: vi.fn(),
}));

let host: HTMLElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  mocks.signOut.mockReset();
  mocks.email = "ada@example.com";
  mocks.switchMutate.mockReset();
  mocks.navigate.mockReset();
  mocks.org = {
    orgId: "org-1",
    orgs: [
      { orgId: "org-1", orgName: "Acme" },
      { orgId: "org-2", orgName: "Globex" },
    ],
    access: { orgCreation: "open" },
  };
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

  const organizations = () => [
    ...document.querySelectorAll<HTMLElement>('[role="menuitemradio"]'),
  ];

  it("lists every organization in a labelled group with the active one checked", async () => {
    await openMenu();
    expect(document.body.textContent).not.toContain("navigation.organizations");
    expect(
      document.querySelector('[role="group"]')?.getAttribute("aria-label"),
    ).toBe("navigation.organizations");
    expect(organizations().map((row) => row.textContent)).toEqual([
      "Acme",
      "Globex",
    ]);
    expect(
      organizations().map((row) => row.getAttribute("aria-checked")),
    ).toEqual(["true", "false"]);
    expect(item("navigation.inviteMembers")).toBeUndefined();
    expect(item("agentChat.accountMenu.usage")).toBeUndefined();
  });

  it("switches to the picked organization", async () => {
    await openMenu();
    await act(async () => organizations()[1]?.click());
    expect(mocks.switchMutate).toHaveBeenCalledWith(
      "org-2",
      expect.any(Object),
    );
  });

  it("closes the menu once the server saves the switch", async () => {
    await openMenu();
    await act(async () => organizations()[1]?.click());
    expect(document.querySelector('[role="menu"]')).not.toBeNull();
    await act(async () => mocks.switchOptions?.onPersisted?.("org-2"));
    expect(document.querySelector('[role="menu"]')).toBeNull();
  });

  it("does not switch when the active organization is picked", async () => {
    await openMenu();
    await act(async () => organizations()[0]?.click());
    expect(mocks.switchMutate).not.toHaveBeenCalled();
  });

  it("offers Create organization", async () => {
    await openMenu();
    expect(item("agentChat.accountMenu.createOrganization")).toBeDefined();
  });

  it("hides Create organization when creation is closed", async () => {
    mocks.org = {
      orgId: "org-1",
      orgs: [{ orgId: "org-1", orgName: "Acme" }],
      access: { orgCreation: "closed" },
    };
    await openMenu();
    expect(item("agentChat.accountMenu.createOrganization")).toBeUndefined();
  });

  it.each([
    [false, false],
    [true, true],
  ])(
    "under restricted creation, offers Create organization only when the account may (%s)",
    async (canCreateOrg, offered) => {
      mocks.org = {
        orgId: "org-1",
        orgs: [{ orgId: "org-1", orgName: "Acme" }],
        access: { orgCreation: "restricted", canCreateOrg },
      };
      await openMenu();
      expect(
        item("agentChat.accountMenu.createOrganization") !== undefined,
      ).toBe(offered);
    },
  );

  it("holds only Create organization, Settings and Log out as actions", async () => {
    await openMenu();
    expect(
      [...document.querySelectorAll('[role="menuitem"]')].map(
        (row) => row.textContent,
      ),
    ).toEqual([
      "agentChat.accountMenu.createOrganization…",
      "agentChat.common.settings",
      "agentChat.auth.logOut",
    ]);
  });

  it("opens account Settings", async () => {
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
