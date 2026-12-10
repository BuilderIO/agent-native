// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  read: vi.fn(),
  write: vi.fn(),
}));

vi.mock("@agent-native/core/client/application-state", () => ({
  readClientAppState: mocks.read,
  writeClientAppState: mocks.write,
}));
vi.mock("@agent-native/core/client/hooks", () => ({
  getBrowserTabId: () => "tab1",
}));

import { useInteractLocation } from "./use-interact-location";

type Props = Parameters<typeof useInteractLocation>[0];

const screens = [
  { id: "cart", url: "https://app.example/cart" },
  { id: "cart-empty", url: "https://app.example/cart" },
];
const screenMetadata = {
  "cart-empty": {
    appCapture: { location: { route: "/cart", state: "empty" } },
  },
};

function Harness(props: Props) {
  useInteractLocation(props);
  return null;
}

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let root: ReturnType<typeof createRoot>;
async function render(overrides: Partial<Props>) {
  const props: Props = {
    enabled: true,
    designId: "d1",
    interactActive: true,
    activeScreenId: "cart",
    screens,
    screenMetadata,
    liveRoutePathsByScreenId: {},
    setLiveRoutePath: vi.fn(),
    focusScreen: vi.fn(),
    ...overrides,
  };
  await act(async () => root.render(<Harness {...props} />));
  return props;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  mocks.read.mockResolvedValue(null);
  mocks.write.mockResolvedValue(undefined);
  root = createRoot(document.body.appendChild(document.createElement("div")));
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.useRealTimers();
  document.body.innerHTML = "";
});

describe("useInteractLocation", () => {
  it("reads and writes nothing while the flag is off", async () => {
    await render({
      enabled: false,
      liveRoutePathsByScreenId: { cart: "/cart?x=1" },
    });
    await act(async () => vi.advanceTimersByTimeAsync(1000));
    expect(mocks.read).not.toHaveBeenCalled();
    expect(mocks.write).not.toHaveBeenCalled();
  });

  it("restores the saved page and state", async () => {
    mocks.read.mockResolvedValue({
      designId: "d1",
      screenId: "cart",
      route: "/cart",
      state: "empty",
    });
    const props = await render({});
    expect(mocks.read).toHaveBeenCalledWith("design-interact-location:tab1");
    expect(props.setLiveRoutePath).toHaveBeenCalledWith(
      "cart",
      "/cart?an-state=empty",
    );
  });

  it("saves the live page under this tab's key once it settles", async () => {
    await render({
      liveRoutePathsByScreenId: { cart: "/cart?an-state=empty" },
    });
    expect(mocks.write).not.toHaveBeenCalled();
    await act(async () => vi.advanceTimersByTimeAsync(500));
    expect(mocks.write).toHaveBeenCalledWith("design-interact-location:tab1", {
      designId: "d1",
      screenId: "cart",
      route: "/cart",
      state: "empty",
    });
  });

  it("refuses a saved location with an off-site route", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    mocks.read.mockResolvedValue({
      designId: "d1",
      screenId: "cart",
      route: "/\\evil.example",
    });
    const props = await render({});
    expect(props.setLiveRoutePath).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalled();
  });

  it("refocuses the frame with the matching state when Interact is left", async () => {
    const live = { cart: "/cart?an-state=empty" };
    const props = await render({ liveRoutePathsByScreenId: live });
    await render({
      ...props,
      interactActive: false,
      liveRoutePathsByScreenId: live,
    });
    expect(props.focusScreen).toHaveBeenCalledWith("cart-empty");
    expect(props.setLiveRoutePath).toHaveBeenCalledWith("cart", "/cart");
  });
});
