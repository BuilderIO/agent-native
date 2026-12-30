// @vitest-environment happy-dom
// oracle-change: renders the real design-system dialog parts instead of mocks, so the popup-is-the-form structure and DialogClose cancel are exercised
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { must } from "@/lib/design-tool-paste/test-support";

import {
  CreateOrganizationButton,
  CreateOrganizationDialog,
} from "./CreateOrganizationDialog";

const mocks = vi.hoisted(() => ({
  create: {
    mutate: vi.fn(),
    reset: vi.fn(),
    isPending: false,
    error: null as Error | null,
  },
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));
vi.mock("@agent-native/core/client/org", () => ({
  useCreateOrg: () => mocks.create,
}));
let host: HTMLElement;
let root: Root;
const onOpenChange = vi.fn();
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  mocks.create = {
    mutate: vi.fn(),
    reset: vi.fn(),
    isPending: false,
    error: null,
  };
  onOpenChange.mockReset();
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

const render = (open = true) =>
  act(async () =>
    root.render(
      <CreateOrganizationDialog open={open} onOpenChange={onOpenChange} />,
    ),
  );
const input = () => document.querySelector("input") as HTMLInputElement;
const submit = () =>
  [...document.querySelectorAll("button")].find(
    (b) => b.textContent === "agentChat.accountMenu.create",
  ) as HTMLButtonElement;
const cancel = () =>
  [...document.querySelectorAll("button")].find(
    (b) => b.textContent === "agentChat.common.cancel",
  ) as HTMLButtonElement;
const type = async (value: string) => {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set;
  await act(async () => {
    setter?.call(input(), value);
    input().dispatchEvent(new Event("input", { bubbles: true }));
  });
};
const submitForm = () =>
  act(async () => {
    document
      .querySelector("form")
      ?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });

describe("CreateOrganizationDialog", () => {
  it("renders nothing while closed", async () => {
    await render(false);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it("makes the popup the form, with header, field and footer as its rows", async () => {
    await render();
    const popup = document.querySelector('[role="dialog"]');
    expect(popup?.tagName).toBe("FORM");
    for (const row of [".dialog-header", ".field", ".dialog-footer"]) {
      expect(popup?.querySelector(`:scope > ${row}`)).not.toBeNull();
    }
    expect(popup?.querySelector("[class*='mt-']")).toBeNull();
  });

  it("keeps Create disabled and does not submit a blank name", async () => {
    await render();
    expect(submit().disabled).toBe(true);
    await type("   ");
    expect(submit().disabled).toBe(true);
    await submitForm();
    expect(mocks.create.mutate).not.toHaveBeenCalled();
  });

  it("creates with the trimmed name and closes on success", async () => {
    await render();
    await type("  Acme Design  ");
    expect(submit().disabled).toBe(false);
    await submitForm();
    expect(mocks.create.mutate).toHaveBeenCalledWith(
      "Acme Design",
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
    const { onSuccess } = must(mocks.create.mutate.mock.calls[0])[1] as {
      onSuccess: () => void;
    };
    await act(async () => onSuccess());
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("shows the server error beside the field", async () => {
    mocks.create.error = new Error("Name already taken");
    await render();
    expect(document.querySelector(".field-error")?.textContent).toBe(
      "Name already taken",
    );
  });

  it("locks the form and ignores dismissal while creating", async () => {
    mocks.create.isPending = true;
    await render();
    expect(input().disabled).toBe(true);
    expect(submit().disabled).toBe(true);
    expect(cancel().disabled).toBe(true);
    await act(async () => cancel().click());
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("resets the mutation and name when cancelled", async () => {
    await render();
    await type("Draft");
    await act(async () => cancel().click());
    expect(mocks.create.reset).toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe("CreateOrganizationButton", () => {
  it("opens the dialog only on an explicit click", async () => {
    await act(async () => root.render(<CreateOrganizationButton />));
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    await act(async () => host.querySelector("button")?.click());
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    expect(mocks.create.mutate).not.toHaveBeenCalled();
  });
});
