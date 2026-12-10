import { afterEach, describe, expect, it, vi } from "vitest";

const sonner = vi.hoisted(() => {
  const message = Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
    loading: vi.fn(),
    dismiss: vi.fn(),
  });
  return message;
});
vi.mock("sonner", () => ({ toast: sonner }));

import { setAgentKitControlsRoute } from "../../design-system/agentkit-controls-route.js";
import { toast as baseUiToast } from "../../ui/base-ui/toast.js";
import { toast } from "./toast.js";

afterEach(() => {
  setAgentKitControlsRoute(undefined);
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("app toast, default route", () => {
  it("calls sonner synchronously with the arguments it was given", () => {
    expect(toast("Hidden", { id: "a", duration: 1000 })).toBe(undefined);
    toast.info("Info");
    toast.dismiss("a");
    expect(sonner).toHaveBeenCalledWith("Hidden", { id: "a", duration: 1000 });
    expect(sonner.info).toHaveBeenCalledWith("Info");
    expect(sonner.dismiss).toHaveBeenCalledWith("a");
  });
});

describe("app toast, Base UI route", () => {
  it("raises each kind through the Base UI toast", () => {
    setAgentKitControlsRoute("base-ui");
    const add = vi.spyOn(baseUiToast, "add").mockReturnValue("generated");
    toast("Plain");
    toast.success("Saved", { description: "Done", duration: 1800 });
    toast.error("Failed", { id: 7 });
    toast.info("Heads up");
    toast.warning("Careful", { duration: Infinity });
    toast.loading("Working", { id: "job" });
    expect(add.mock.calls.map(([options]) => options)).toEqual([
      { title: "Plain" },
      {
        title: "Saved",
        type: "success",
        description: "Done",
        timeout: 1800,
      },
      { title: "Failed", id: "7", type: "error" },
      { title: "Heads up", color: "info" },
      { title: "Careful", color: "warning", timeout: 0 },
      { title: "Working", id: "job", type: "loading", timeout: 0 },
    ]);
    expect(sonner.success).not.toHaveBeenCalled();
  });

  it("runs the action, then closes the toast it returned", () => {
    setAgentKitControlsRoute("base-ui");
    const add = vi.spyOn(baseUiToast, "add").mockReturnValue("generated");
    const close = vi.spyOn(baseUiToast, "close").mockImplementation(() => {});
    const onClick = vi.fn();
    const id = toast("Hidden", { action: { label: "Undo", onClick } });
    expect(id).toBe("generated");
    const actionProps = add.mock.calls[0]?.[0].actionProps;
    actionProps?.onClick?.({} as never);
    expect(onClick).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledWith("generated");
  });

  it("dismisses one toast or all of them", () => {
    setAgentKitControlsRoute("base-ui");
    const close = vi.spyOn(baseUiToast, "close").mockImplementation(() => {});
    toast.dismiss(3);
    toast.dismiss();
    expect(close).toHaveBeenNthCalledWith(1, "3");
    expect(close).toHaveBeenNthCalledWith(2, undefined);
  });
});
