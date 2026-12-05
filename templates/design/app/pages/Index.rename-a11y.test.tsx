// @vitest-environment happy-dom

import assert from "node:assert/strict";

import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  type UseMutationOptions,
} from "@tanstack/react-query";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import Index from "./Index";

type DesignMutationOptions = Pick<
  UseMutationOptions<unknown, Error, Record<string, unknown>>,
  "mutationKey" | "onSettled"
>;

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  updateDesign: vi.fn(),
  setSearchParams: vi.fn(),
  queryClient: {
    setQueryData: vi.fn(),
    setQueriesData: vi.fn(),
    invalidateQueries: vi.fn(),
    isMutating: (...args: Parameters<QueryClient["isMutating"]>) =>
      mutationClient.isMutating(...args),
  },
  promptPopoverProps: undefined as Record<string, unknown> | undefined,
}));

vi.mock("../lib/an-studio", () => ({ useAnStudioEnabled: () => false }));
vi.mock("@agent-native/core/client/labs", () => ({
  useLab: () => false,
}));

vi.mock("@agent-native/core/client/labs/use-lab", () => ({
  useLab: () => false,
}));

vi.mock("@agent-native/core/client/agent-chat", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/agent-chat")
  >()),
  useAgentEngineConfigured: () => ({ state: "configured", missing: false }),
  useChatModels: () => ({
    availableModels: [],
    configuredModels: [],
    defaultModel: "",
    selectedModel: "",
    selectedEngine: "",
    selectedEffort: "medium",
    isLoading: false,
    selectionReady: true,
    unavailableSelection: null,
    onModelChange: vi.fn(),
    onEffortChange: vi.fn(),
    refreshEngines: vi.fn(),
  }),
}));

vi.mock(
  "@agent-native/toolkit/app/chat/composer/index",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("@agent-native/toolkit/app/chat/composer/index")
    >()),
    PromptComposer: () => null,
    snapshotComposerContextItems: (items: unknown) => items,
    useAgentKitCapabilities: () => ({
      data: { sources: { figma: { available: false } }, integrations: [] },
    }),
    useAgentKitIntegrationMenu: () => ({
      id: "integrations",
      label: "Integrations",
      intent: "invoke-integration",
      picker: {},
    }),
  }),
);

vi.mock("@agent-native/toolkit/app/chat/chat/run-recovery", () => ({
  BuilderSetupCard: () => null,
  BuilderSetupContent: () => null,
}));

vi.mock("@agent-native/toolkit/app/settings", () => ({
  useBuilderConnectFlow: () => ({ connecting: false, start: vi.fn() }),
  BuilderConnectPopover: () => null,
}));

vi.mock("@/components/templates/TemplatePreview", () => ({
  TemplatePreview: () => null,
}));

vi.mock("@agent-native/core/client/collab", () => ({
  emailToColor: () => "#000000",
  emailToName: (email: string) => email,
}));

vi.mock("@agent-native/core/client/org", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/org")>()),
  useOrg: () => ({ data: undefined }),
  useOrgMembers: () => ({ data: undefined }),
}));

vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: (name: string) => {
    if (name === "list-designs") {
      return {
        data: {
          count: 2,
          totalCount: 2,
          designs: [
            {
              id: "design-1",
              title: "Untitled Design",
              projectType: "prototype",
              updatedAt: "2026-08-01T00:00:00.000Z",
            },
            {
              id: "design-2",
              title: "Another Design",
              projectType: "prototype",
              updatedAt: "2026-08-01T00:00:00.000Z",
            },
          ],
        },
        isLoading: false,
        isSuccess: true,
      };
    }
    return { data: undefined, isLoading: false };
  },
  useActionMutation: (name: string, options?: DesignMutationOptions) =>
    useMutation({
      ...options,
      mutationFn:
        name === "update-design" ? mocks.updateDesign : async () => undefined,
    }),
  useSession: () => ({ session: null, isLoading: false }),
  useAvatarUrl: () => null,
  useChangeVersion: () => 0,
  useChangeVersions: () => 0,
  getBrowserTabId: () => "tab-1",
  readClientAppState: async () => null,
  setClientAppState: async () => undefined,
}));

vi.mock("@agent-native/core/client/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/i18n")>()),
  useFormatters: () => ({
    formatDate: (value: string) => value,
    formatNumber: String,
  }),
  useT: () => (key: string) => key,
}));

vi.mock("@agent-native/toolkit/app-shell", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/toolkit/app-shell")>()),
  useSetPageTitle: () => {},
}));

vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-query")>()),
  useQueryClient: () => mocks.queryClient,
  useQuery: () => ({
    data: undefined,
    isError: false,
    isPending: false,
    refetch: vi.fn(),
  }),
}));

vi.mock("react-router", () => ({
  useLocation: () => ({ search: "", hash: "", key: "test" }),
  useNavigationType: () => "POP",
  useNavigate: () => mocks.navigate,
  useSearchParams: () => [new URLSearchParams(), mocks.setSearchParams],
  Link: ({ children }: { children: unknown }) => <>{children as never}</>,
}));

vi.mock("nanoid", () => ({
  nanoid: () => "design-new",
}));

vi.mock("sonner", () => ({
  toast: { error: vi.fn() },
}));

vi.mock("@/components/editor/PromptDialog", () => ({
  default: (props: Record<string, unknown>) => {
    mocks.promptPopoverProps = props;
    return null;
  },
}));

vi.mock("@/lib/agent-chat", () => ({
  sendToDesignAgentChat: vi.fn(),
}));

vi.mock("@/lib/pending-generation", () => ({
  writePendingGeneration: vi.fn(),
  clearPendingGeneration: vi.fn(),
}));

vi.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenu: ({ children }: { children?: React.ReactNode }) => (
    <>{children}</>
  ),
  DropdownMenuTrigger: ({ children }: { children?: React.ReactNode }) => (
    <>{children}</>
  ),
  DropdownMenuContent: ({ children }: { children?: React.ReactNode }) => (
    <>{children}</>
  ),
  DropdownMenuRadioGroup: ({ children }: { children?: React.ReactNode }) => (
    <>{children}</>
  ),
  DropdownMenuRadioItem: ({ children }: { children?: React.ReactNode }) => (
    <>{children}</>
  ),
  DropdownMenuItem: ({
    children,
    disabled,
    onClick,
  }: {
    children?: React.ReactNode;
    disabled?: boolean;
    onClick?: () => void;
  }) => (
    <button type="button" role="menuitem" disabled={disabled} onClick={onClick}>
      {children}
    </button>
  ),
}));

vi.mock("@/components/ui/tooltip", () => ({
  Tooltip: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  TooltipTrigger: ({ children }: { children?: React.ReactNode }) => (
    <>{children}</>
  ),
  TooltipContent: ({ children }: { children?: React.ReactNode }) => (
    <>{children}</>
  ),
}));

let container: HTMLDivElement;
let root: Root;
let mutationClient: QueryClient;

async function renderIndex(show: boolean) {
  await act(async () => {
    root.render(
      <QueryClientProvider client={mutationClient}>
        {show ? <Index /> : null}
      </QueryClientProvider>,
    );
  });
  if (!show) return;
  const recentTab = Array.from(
    container.querySelectorAll<HTMLElement>('[role="tab"]'),
  ).find((tab) => tab.textContent === "home.recent");
  await act(async () => {
    recentTab?.dispatchEvent(
      new MouseEvent("mousedown", { bubbles: true, button: 0 }),
    );
  });
}

beforeEach(async () => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  vi.clearAllMocks();
  mocks.updateDesign.mockReset().mockResolvedValue(undefined);
  mocks.promptPopoverProps = undefined;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  mutationClient = new QueryClient();
  await renderIndex(true);
});

afterEach(async () => {
  await act(async () => root.unmount());
  mutationClient.clear();
  container.remove();
  document.body.replaceChildren();
});

function resolveAccessibleName(input: HTMLInputElement): string | null {
  const ariaLabel = input.getAttribute("aria-label");
  if (ariaLabel) return ariaLabel;

  const labelledbyId = input.getAttribute("aria-labelledby");
  if (labelledbyId) {
    return document.getElementById(labelledbyId)?.textContent ?? null;
  }

  if (input.id) {
    const label = document.body.querySelector(`label[for="${input.id}"]`);
    if (label) return label.textContent;
  }

  return null;
}

describe("Index rename dialog accessibility", () => {
  it("gives the rename text input an accessible name, not just a placeholder", async () => {
    const renameItem = Array.from(
      document.body.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ).find((el) => el.textContent === "home.rename");
    expect(renameItem).toBeTruthy();

    await act(async () => {
      renameItem!.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    const input = document.body.querySelector<HTMLInputElement>(
      'input[placeholder="home.designName"]',
    );
    expect(input).toBeTruthy();

    expect(resolveAccessibleName(input!)).toBeTruthy();
  });

  it("gives the Recent tab search input an accessible name", () => {
    const search = container.querySelector<HTMLInputElement>(
      'input[placeholder="home.searchPlaceholder"]',
    );
    expect(search).toBeTruthy();
    expect(resolveAccessibleName(search!)).toBeTruthy();
  });

  it("blocks another rename of the saving project after returning to Home", async () => {
    let finishSave: (() => void) | undefined;
    const pendingSave = new Promise<void>((resolve) => {
      finishSave = resolve;
    });
    mocks.updateDesign.mockReturnValueOnce(pendingSave);
    const renameItems = () =>
      Array.from(
        container.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'),
      ).filter((item) => item.textContent === "home.rename");

    vi.useFakeTimers();
    try {
      await act(async () => {
        renameItems()[0]?.click();
        await vi.advanceTimersByTimeAsync(0);
      });
    } finally {
      vi.useRealTimers();
    }
    const input = document.body.querySelector<HTMLInputElement>(
      'input[aria-label="home.designName"]',
    );
    assert.ok(input);
    await act(async () => {
      expect(
        Reflect.set(HTMLInputElement.prototype, "value", "New name", input),
      ).toBe(true);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const save = Array.from(document.body.querySelectorAll("button")).find(
      (button) => button.textContent === "home.save",
    );
    assert.ok(save);
    await act(async () => save.click());
    expect(mocks.updateDesign).toHaveBeenCalledTimes(1);
    expect(mocks.updateDesign.mock.calls[0]?.[0]).toEqual({
      id: "design-1",
      title: "New name",
    });
    try {
      expect(renameItems()[0]?.disabled).toBe(true);
      expect(renameItems()[1]?.disabled).toBe(false);

      await renderIndex(false);
      await renderIndex(true);
      expect(renameItems()[0]?.disabled).toBe(true);
      expect(renameItems()[1]?.disabled).toBe(false);
    } finally {
      vi.useFakeTimers();
      try {
        await act(async () => {
          assert.ok(finishSave);
          finishSave();
          await vi.advanceTimersByTimeAsync(0);
        });
      } finally {
        vi.useRealTimers();
      }
    }
    expect(renameItems()[0]?.disabled).toBe(false);
  });
  // oracle-change: Creative context removed from Design; its assertions no longer apply
});
