// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const server = vi.hoisted(() => ({
  mods: true,
  read: "ready" as "ready" | "pending" | "failed",
  user: "ana",
  rerender: () => {},
  onServerResult: undefined as ((data: { mods: boolean }) => void) | undefined,
}));
vi.mock("@agent-native/core/client/use-session", () => ({
  useSession: () => ({
    status: "authenticated",
    session: { userId: server.user },
  }),
}));
vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: (
    _action: string,
    _params: undefined,
    options: { onServerResult?: (data: { mods: boolean }) => void },
  ) => {
    server.onServerResult = options.onServerResult;
    return {
      data: server.read === "ready" ? { mods: server.mods } : undefined,
      isPending: server.read === "pending",
      isError: server.read === "failed",
      refetch: async () => refresh(),
    };
  },
  useActionMutation: () => ({
    mutateAsync: async ({ mods }: { mods: boolean }) => {
      server.mods = mods;
      return { mods };
    },
  }),
}));

import {
  ModsProvider,
  useModsCommand,
  useModsConfirmedOff,
  useModsOn,
} from "./mods-provider.js";
import { useStarterMod } from "./starter-mods.js";

vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

let host: HTMLDivElement;
let root: Root;

function Probe() {
  const command = useModsCommand();
  return (
    <button
      data-confirmed-off={useModsConfirmedOff()}
      onClick={() => void command?.toggle()}
    >
      {`${useModsOn()} ${useStarterMod("board")} ${command?.turn}`}
    </button>
  );
}

const render = (pinnedOff = false) =>
  root.render(
    <ModsProvider appId="demo-2" pinnedOff={pinnedOff}>
      <Probe />
    </ModsProvider>,
  );
const mount = () => {
  act(() => root.unmount());
  root = createRoot(host);
  act(() => render());
};
const press = () => act(async () => host.querySelector("button")?.click());

function refresh() {
  const isSuccess = server.read === "ready";
  if (isSuccess) server.onServerResult?.({ mods: server.mods });
  server.rerender();
  return { isSuccess };
}

beforeEach(() => {
  window.localStorage.clear();
  Object.assign(server, { mods: true, read: "ready", user: "ana" });
  server.rerender = () => render();
  Reflect.set(window, "__agentNativeStarterMods", ["board"]);
  host = document.createElement("div");
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  Reflect.deleteProperty(window, "__agentNativeStarterMods");
});

it("turns installed starter mods off with the switch and back on after it", async () => {
  mount();
  expect(host.textContent).toBe("true true off");
  await press();
  expect(host.textContent).toBe("false false on");
  await press();
  expect(host.textContent).toBe("true true off");

  act(() => render(true));
  expect(host.textContent).toBe("false false undefined");
});

it("keeps a person's off choice while the read is pending or has failed", async () => {
  mount();
  await press();
  expect(host.querySelector('[data-confirmed-off="true"]')).not.toBeNull();
  server.read = "pending";
  mount();
  expect(host.textContent).toBe("false false undefined");
  expect(host.querySelector('[data-confirmed-off="false"]')).not.toBeNull();
  server.read = "failed";
  mount();
  expect(host.textContent).toBe("false false on");
  await press();
  expect(host.textContent).toBe("true true off");
});

it("shows the original, with the command, when a choice was never confirmed here", async () => {
  mount();
  server.read = "failed";
  mount();
  expect(host.textContent).toBe("false false on");
  window.localStorage.clear();
  mount();
  expect(host.textContent).toBe("false false on");
});

it("does not apply one person's choice to another", async () => {
  mount();
  await press();
  Object.assign(server, { read: "pending", user: "ben" });
  mount();
  expect(host.textContent).toBe("true true undefined");
});

it("applies a later server choice after the first readback fails", async () => {
  mount();
  server.read = "failed";
  await press();
  expect(host.textContent).toBe("false false on");

  Object.assign(server, { mods: true, read: "ready" });
  await act(async () => {
    refresh();
  });
  expect(host.textContent).toBe("true true off");
});
