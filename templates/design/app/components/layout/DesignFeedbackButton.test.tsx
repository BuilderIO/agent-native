// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DesignFeedbackButton } from "./DesignFeedbackButton";

const mocks = vi.hoisted(() => ({
  submit: vi.fn(),
  url: "https://forms.example.test/f/feedback" as string | null,
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));
vi.mock("@agent-native/core/client/use-session", () => ({
  useSession: () => ({ session: { email: "ada@example.com" } }),
}));
vi.mock("@agent-native/toolkit/app/feedback", () => ({
  submitFeedbackForm: mocks.submit,
}));
vi.mock("@agent-native/toolkit/app/feedback/FeedbackButton", () => ({
  resolveFeedbackUrl: () => mocks.url,
}));

let host: HTMLElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  mocks.submit.mockReset();
  mocks.url = "https://forms.example.test/f/feedback";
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

async function mount(variant: "sidebar" | "icon" | "text" = "sidebar") {
  await act(async () =>
    root.render(<DesignFeedbackButton variant={variant} />),
  );
}
const textarea = () => document.querySelector("textarea");
async function type(value: string) {
  await act(async () => {
    const setValue = Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      "value",
    )?.set;
    setValue?.call(textarea(), value);
    textarea()?.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("DesignFeedbackButton", () => {
  it("renders nothing without a feedback form", async () => {
    mocks.url = null;
    await mount();
    expect(host.innerHTML).toBe("");
  });

  it("names the icon variant for assistive tech", async () => {
    await mount("icon");
    expect(host.querySelector("button")?.getAttribute("aria-label")).toBe(
      "feedback.label",
    );
  });

  it("sends the note with the signed-in email, then confirms", async () => {
    mocks.submit.mockResolvedValue("submitted");
    await mount();
    await act(async () => host.querySelector("button")?.click());
    await type("  Love it  ");
    await act(async () =>
      document
        .querySelector<HTMLButtonElement>('button[type="submit"]')
        ?.click(),
    );
    expect(mocks.submit).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "https://forms.example.test/f/feedback",
        value: "  Love it  ",
        submitterEmail: "ada@example.com",
      }),
    );
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain("feedback.success"),
    );
  });

  it("shows the failure and keeps the note", async () => {
    mocks.submit.mockRejectedValue(new Error("submit failed (500)"));
    await mount();
    await act(async () => host.querySelector("button")?.click());
    await type("Broken");
    await act(async () =>
      document
        .querySelector<HTMLButtonElement>('button[type="submit"]')
        ?.click(),
    );
    expect(document.querySelector('[role="alert"]')?.textContent).toBe(
      "submit failed (500)",
    );
    expect(textarea()?.value).toBe("Broken");
  });
});
