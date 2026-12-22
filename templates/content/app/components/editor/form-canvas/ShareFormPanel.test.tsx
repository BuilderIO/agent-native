// @vitest-environment happy-dom

import { SESSION_REPLAY_DEFAULT_BLOCK_SELECTOR } from "@agent-native/core/client/session-replay-privacy";
import type { ContentFormSettings } from "@shared/content-forms";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  settings: { current: undefined as unknown },
  callAction: vi.fn(),
  copy: vi.fn(async () => true),
  toastError: vi.fn(),
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));
vi.mock("@agent-native/core/client/api-path", () => ({
  appPath: (path: string) => path,
}));
vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: (
    name: string,
    params: unknown,
    options?: { enabled?: boolean },
  ) =>
    useQuery({
      queryKey: ["action", name, params],
      queryFn: async () => mocks.settings.current,
      enabled: options?.enabled !== false,
    }),
  callAction: mocks.callAction,
}));
vi.mock("@agent-native/toolkit/clipboard", () => ({
  writeClipboardText: mocks.copy,
}));
vi.mock("sonner", () => ({ toast: { error: mocks.toastError } }));

import { ShareFormPanel } from "./ShareFormPanel";

const FORM = { databaseId: "study", viewId: "intake" };

function settings(overrides: Partial<ContentFormSettings> = {}) {
  return {
    ...FORM,
    canLimitToOrganization: true,
    configured: true,
    audience: "anonymous",
    oneAnswerPerPerson: false,
    acceptingAnswers: true,
    thankYouMessage: "",
    canvasDocumentId: "page-1",
    link: { token: "token-1", path: "/form/token-1" },
    ...overrides,
  } satisfies ContentFormSettings;
}

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
let client: QueryClient;

beforeEach(() => {
  mocks.callAction.mockReset();
  mocks.copy.mockClear();
  mocks.toastError.mockClear();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

async function settle() {
  for (let index = 0; index < 5; index += 1) {
    await act(async () => {
      // fixed-sleep-ok: React Query hands each result to React on a zero-delay timer, and nothing else marks that moment
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

async function show(onLeave?: () => void) {
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={["/page/page-1"]}>
          <Routes>
            <Route
              path="/page/page-1"
              element={
                <ShareFormPanel
                  form={FORM}
                  formName="Sleep study intake"
                  onLeave={onLeave}
                />
              }
            />
            <Route
              path="/page/study-page"
              element={<p data-testid="answers-view">answers</p>}
            />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  });
  await settle();
}

function byText(selector: string, text: string) {
  return [...document.querySelectorAll<HTMLElement>(selector)].find(
    (element) => element.textContent.trim() === text,
  );
}

async function openAudiences() {
  const trigger = document.querySelector<HTMLButtonElement>(
    'button[aria-label="formShare.whoAnswers"]',
  );
  await act(async () => {
    trigger?.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
    );
  });
  await settle();
}

async function chooseAudience(label: string) {
  await openAudiences();
  const item = byText('[role="menuitemradio"]', label);
  await act(async () => item?.click());
  await settle();
}

function audiences() {
  return [...document.querySelectorAll('[role="menuitemradio"]')].map((item) =>
    item.textContent.trim(),
  );
}

describe("the Share form panel", () => {
  it("makes the form's link the first time it opens", async () => {
    mocks.settings.current = settings({ configured: false, link: null });
    mocks.callAction.mockImplementation(async () =>
      settings({ audience: "signed_in" }),
    );
    await show();

    expect(mocks.callAction.mock.calls).toEqual([
      ["configure-content-form", FORM],
    ]);
    const link = document.querySelector<HTMLInputElement>("input[readonly]");
    expect(link?.value).toBe(`${window.location.origin}/form/token-1`);
    expect(document.body.textContent).toContain("formShare.audienceSignedIn");
  });

  it("offers one answer per person only while the form asks people to sign in", async () => {
    mocks.settings.current = settings({ audience: "anonymous" });
    mocks.callAction.mockResolvedValueOnce(settings({ audience: "signed_in" }));
    await show();
    expect(document.body.textContent).not.toContain(
      "formShare.oneAnswerPerPerson",
    );

    await chooseAudience("formShare.audienceSignedIn");

    expect(mocks.callAction).toHaveBeenCalledWith("configure-content-form", {
      ...FORM,
      audience: "signed_in",
    });
    expect(document.body.textContent).toContain("formShare.oneAnswerPerPerson");
  });

  it("offers Signed in plus the organization only for a collection in one", async () => {
    mocks.settings.current = settings({ canLimitToOrganization: false });
    await show();
    await openAudiences();
    expect(audiences()).toEqual([
      "formShare.audienceAnonymous",
      "formShare.audienceSignedIn",
    ]);
  });

  it("turns one answer per person off when the form goes anonymous", async () => {
    mocks.settings.current = settings({
      audience: "signed_in",
      oneAnswerPerPerson: true,
    });
    mocks.callAction.mockResolvedValueOnce(settings({ audience: "anonymous" }));
    await show();
    await chooseAudience("formShare.audienceAnonymous");

    expect(mocks.callAction).toHaveBeenCalledWith("configure-content-form", {
      ...FORM,
      audience: "anonymous",
      oneAnswerPerPerson: false,
    });
  });

  it("saves the thank-you message when you leave it, and copies the link", async () => {
    mocks.settings.current = settings();
    mocks.callAction.mockResolvedValueOnce(
      settings({ thankYouMessage: "See you at the lab." }),
    );
    await show();
    const message = document.querySelector<HTMLTextAreaElement>("textarea");
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        "value",
      )?.set?.call(message, "See you at the lab.");
      message?.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => {
      message?.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    });
    await settle();
    expect(mocks.callAction).toHaveBeenCalledWith("configure-content-form", {
      ...FORM,
      thankYouMessage: "See you at the lab.",
    });

    await act(async () => byText("button", "formShare.copyLink")?.click());
    await settle();
    expect(mocks.copy).toHaveBeenCalledWith(
      `${window.location.origin}/form/token-1`,
    );
    expect(byText("button", "formShare.copied")).toBeDefined();
  });

  it("keeps the live link out of session replay's recording of the panel", async () => {
    const token = "Lk7_live_form_link_token_for_replay";
    mocks.settings.current = settings({
      link: { token, path: `/form/${token}` },
    });
    await show();

    const recorded = [...document.body.querySelectorAll("*")].filter(
      (element) => !element.closest(SESSION_REPLAY_DEFAULT_BLOCK_SELECTOR),
    );
    const seen = recorded.flatMap((element) => [
      ...element
        .getAttributeNames()
        .map((attribute) => element.getAttribute(attribute) ?? ""),
      ...[...element.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent ?? ""),
    ]);
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.filter((value) => value.includes(token))).toEqual([]);
    const link = document.querySelector<HTMLInputElement>("input[readonly]");
    expect(link?.value).toContain(token);
    expect(link?.closest(SESSION_REPLAY_DEFAULT_BLOCK_SELECTOR)).not.toBeNull();
    expect(
      document
        .querySelector('a[aria-label="formShare.openLink"]')
        ?.closest(SESSION_REPLAY_DEFAULT_BLOCK_SELECTOR),
    ).not.toBeNull();
  });

  it("makes a new link only after you confirm", async () => {
    mocks.settings.current = settings();
    mocks.callAction.mockResolvedValueOnce(
      settings({ link: { token: "token-2", path: "/form/token-2" } }),
    );
    await show();
    await act(async () => byText("button", "formShare.newLink")?.click());
    await settle();
    expect(mocks.callAction).not.toHaveBeenCalled();

    await act(async () =>
      byText(
        '[role="alertdialog"] button',
        "formShare.newLinkConfirm",
      )?.click(),
    );
    await settle();
    expect(mocks.callAction).toHaveBeenCalledWith("configure-content-form", {
      ...FORM,
      rotateLink: true,
    });
    expect(
      document.querySelector<HTMLInputElement>("input[readonly]")?.value,
    ).toBe(`${window.location.origin}/form/token-2`);
  });

  it("keeps a new link on screen to copy, and reads the page's forms again once the panel closes, so a copy placed on the page stops showing the old one", async () => {
    const placedRead = ["action", "get-content-form", { link: "token-1" }];
    client.setQueryData(placedRead, { title: "Sleep study intake" });
    mocks.settings.current = settings();
    mocks.callAction.mockResolvedValueOnce(
      settings({ link: { token: "token-2", path: "/form/token-2" } }),
    );
    await show();
    await act(async () => byText("button", "formShare.newLink")?.click());
    await act(async () =>
      byText(
        '[role="alertdialog"] button',
        "formShare.newLinkConfirm",
      )?.click(),
    );
    await settle();
    expect(
      document.querySelector<HTMLInputElement>("input[readonly]")?.value,
    ).toBe(`${window.location.origin}/form/token-2`);
    expect(client.getQueryState(placedRead)?.isInvalidated).toBe(false);

    act(() => root.render(<QueryClientProvider client={client} />));
    expect(client.getQueryState(placedRead)?.isInvalidated).toBe(true);
  });

  it("leaves the page's forms alone when the panel closes with the same link", async () => {
    const placedRead = ["action", "get-content-form", { link: "token-1" }];
    client.setQueryData(placedRead, { title: "Sleep study intake" });
    mocks.settings.current = settings();
    mocks.callAction.mockResolvedValueOnce(
      settings({ acceptingAnswers: false }),
    );
    await show();
    await act(async () =>
      document.querySelector<HTMLElement>('[role="switch"]')?.click(),
    );
    await settle();

    act(() => root.render(<QueryClientProvider client={client} />));
    expect(client.getQueryState(placedRead)?.isInvalidated).toBe(false);
  });

  it("puts a setting back and says so when it can't be saved", async () => {
    mocks.settings.current = settings();
    mocks.callAction.mockRejectedValueOnce(new Error("offline"));
    await show();
    const accepting =
      document.querySelectorAll<HTMLButtonElement>('[role="switch"]');
    expect(accepting).toHaveLength(1);
    await act(async () => accepting[0]?.click());
    await settle();

    expect(mocks.toastError).toHaveBeenCalledWith(
      "formShare.saveFailed",
      expect.anything(),
    );
    expect(
      document.querySelector('[role="switch"]')?.getAttribute("aria-checked"),
    ).toBe("true");
  });
  it("stores and shows the last audience picked, however fast the picks come", async () => {
    mocks.settings.current = settings({ audience: "signed_in" });
    const answers: Array<{
      resolve: (value: unknown) => void;
      reject: (error: unknown) => void;
    }> = [];
    mocks.callAction.mockImplementation(
      () => new Promise((resolve, reject) => answers.push({ resolve, reject })),
    );
    await show();

    await chooseAudience("formShare.audienceAnonymous");
    await chooseAudience("formShare.audienceOrganization");
    await chooseAudience("formShare.audienceAnonymous");
    await chooseAudience("formShare.audienceOrganization");
    expect(mocks.callAction).toHaveBeenCalledTimes(1);
    const shown = () =>
      document.querySelector('button[aria-label="formShare.whoAnswers"]')
        ?.textContent;
    expect(shown()).toBe("formShare.audienceOrganization");

    await act(async () =>
      answers[0]?.reject(new Error("The first one didn't land")),
    );
    await settle();
    expect(shown()).toBe("formShare.audienceOrganization");
    expect(mocks.callAction.mock.calls).toEqual([
      [
        "configure-content-form",
        { ...FORM, audience: "anonymous", oneAnswerPerPerson: false },
      ],
      ["configure-content-form", { ...FORM, audience: "organization" }],
    ]);

    await act(async () =>
      answers[1]?.resolve(settings({ audience: "organization" })),
    );
    await settle();
    expect(shown()).toBe("formShare.audienceOrganization");
    expect(mocks.callAction).toHaveBeenCalledTimes(2);
  });

  it("opens a view of the collection filtered to this form's answers in one step", async () => {
    mocks.settings.current = settings();
    mocks.callAction.mockResolvedValue({
      databaseId: "study",
      databaseDocumentId: "study-page",
      formColumnId: "form-column",
      answersViewId: "answers-view",
      created: true,
    });
    const onLeave = vi.fn();
    await show(onLeave);

    await act(async () => byText("button", "formInline.seeAnswers")?.click());
    await settle();

    expect(mocks.callAction).toHaveBeenCalledWith("show-content-form-answers", {
      ...FORM,
      name: "formInline.answersViewName",
    });
    expect(onLeave).toHaveBeenCalledOnce();
    expect(
      document.querySelector('[data-testid="answers-view"]'),
    ).not.toBeNull();
  });

  it("stays put and says so when the answers can't be opened", async () => {
    mocks.settings.current = settings();
    mocks.callAction.mockRejectedValue(new Error("No access"));
    await show();

    await act(async () => byText("button", "formInline.seeAnswers")?.click());
    await settle();

    expect(mocks.toastError).toHaveBeenCalledWith(
      "formInline.seeAnswersFailed",
    );
    expect(document.querySelector('[data-testid="answers-view"]')).toBeNull();
  });
});
