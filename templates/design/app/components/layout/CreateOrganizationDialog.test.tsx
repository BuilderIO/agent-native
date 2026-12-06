// @vitest-environment happy-dom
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
vi.mock("@agent-native/toolkit/ui/base-ui/dialog", () => ({
  Dialog: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div role="dialog">{children}</div> : null,
  DialogPopup: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  DialogHeader: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  DialogFooter: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  DialogTitle: ({ children }: { children: React.ReactNode }) => (
    <h2>{children}</h2>
  ),
  DialogDescription: ({ children }: { children: React.ReactNode }) => (
    <p>{children}</p>
  ),
}));
vi.mock("@agent-native/toolkit/ui/base-ui/field", () => ({
  Field: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  FieldLabel: ({ children }: { children: React.ReactNode }) => (
    <label>{children}</label>
  ),
  FieldError: ({ children }: { children: React.ReactNode }) => (
    <div role="alert">{children}</div>
  ),
}));
vi.mock("@agent-native/toolkit/ui/base-ui/input", () => ({
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <input {...props} />
  ),
}));
vi.mock("@agent-native/toolkit/ui/base-ui/button", () => ({
  Button: ({
    children,
    loading,
    ...props
  }: React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) => (
    <button {...props} disabled={props.disabled || loading}>
      {children}
    </button>
  ),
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
  vi.unstubAllGlobals();
});

const render = (open = true) =>
  act(async () =>
    root.render(
      <CreateOrganizationDialog open={open} onOpenChange={onOpenChange} />,
    ),
  );
const input = () => host.querySelector("input") as HTMLInputElement;
const submit = () =>
  [...host.querySelectorAll("button")].find(
    (b) => b.textContent === "agentChat.accountMenu.create",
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
    host
      .querySelector("form")
      ?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });

describe("CreateOrganizationDialog", () => {
  it("renders nothing while closed", async () => {
    await render(false);
    expect(host.innerHTML).toBe("");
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
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(
      "Name already taken",
    );
  });

  it("locks the form and ignores dismissal while creating", async () => {
    mocks.create.isPending = true;
    await render();
    expect(input().disabled).toBe(true);
    expect(submit().disabled).toBe(true);
    const cancel = [...host.querySelectorAll("button")].find(
      (b) => b.textContent === "agentChat.common.cancel",
    ) as HTMLButtonElement;
    expect(cancel.disabled).toBe(true);
    await act(async () => cancel.click());
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("resets the mutation and name when cancelled", async () => {
    await render();
    await type("Draft");
    const cancel = [...host.querySelectorAll("button")].find(
      (b) => b.textContent === "agentChat.common.cancel",
    ) as HTMLButtonElement;
    await act(async () => cancel.click());
    expect(mocks.create.reset).toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe("CreateOrganizationButton", () => {
  it("opens the dialog only on an explicit click", async () => {
    await act(async () => root.render(<CreateOrganizationButton />));
    expect(host.querySelector('[role="dialog"]')).toBeNull();
    await act(async () => host.querySelector("button")?.click());
    expect(host.querySelector('[role="dialog"]')).not.toBeNull();
    expect(mocks.create.mutate).not.toHaveBeenCalled();
  });
});
