// @vitest-environment happy-dom

import type {
  ContentFormRead,
  ContentFormReceipt,
} from "@shared/content-forms";
import { formQuestionBlockRaw } from "@shared/form-question-block";
import { act, useContext } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  read: {
    current: undefined as unknown,
  },
  draft: { current: undefined as unknown },
  callAction: vi.fn(),
  session: { current: null as { email: string } | null },
  help: new Map<string, string>(),
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, params?: Record<string, unknown>) =>
    params ? `${key} ${JSON.stringify(params)}` : key,
}));
vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: (
    name: string,
    _params: unknown,
    options?: { enabled?: boolean },
  ) => {
    if (name === "get-content-form") return mocks.read.current;
    if (name === "get-content-form-draft") {
      return options?.enabled === false
        ? { data: undefined, isPending: true }
        : (mocks.draft.current ?? { data: null, isPending: false });
    }
    return { data: undefined, isPending: true };
  },
  callAction: mocks.callAction,
  useSession: () => ({ session: mocks.session.current }),
}));
vi.mock("@agent-native/toolkit/app/blocks", () => ({
  BlockRegistryProvider: ({ children }: { children: React.ReactNode }) =>
    children,
}));
vi.mock("@/blocks/formLinkBlockRegistry", () => ({
  formLinkBlockRegistry: {},
}));
vi.mock("@/components/editor/VisualEditor", async () => {
  const { FormCanvasContext } =
    await import("@/components/editor/form-canvas/form-canvas-context");
  const { FormQuestionRead } =
    await import("@/components/editor/form-canvas/FormQuestionBlock");
  return {
    VisualEditor: ({ content }: { content: string }) => {
      const fill = useContext(FormCanvasContext);
      if (fill?.mode !== "fill") return null;
      return (
        <>
          <p data-testid="page-body">{content.split("\n")[0]}</p>
          {[...fill.questions].map(([blockId, question]) => (
            <FormQuestionRead
              key={blockId}
              blockId={blockId}
              ctx={{} as never}
              data={{
                propertyId: question.key,
                required: question.required,
                ...(mocks.help.has(question.key)
                  ? { help: mocks.help.get(question.key) }
                  : {}),
              }}
            />
          ))}
        </>
      );
    },
  };
});

import { FORM_LINK_DRAFT_PREFIX } from "./form-link-drafts";
import { FormLinkPage, formLinkSignInHref } from "./FormLinkPage";

const TOKEN = "AbCdEfGhIjKlMnOpQrStUvWx";

function studyForm(overrides: Partial<ContentFormRead> = {}): ContentFormRead {
  return {
    title: "Sleep study intake",
    canvas: [
      "Thanks for joining the sleep study.",
      formQuestionBlockRaw("q-name", { propertyId: "name", required: true }),
      formQuestionBlockRaw("q-bed", { propertyId: "bedtime", required: true }),
      formQuestionBlockRaw("q-sleep", { propertyId: "sleep", required: false }),
    ].join("\n"),
    media: null,
    questions: [
      {
        key: "name",
        wording: "Name",
        help: null,
        placeholder: null,
        required: true,
        answerType: "text",
      },
      {
        key: "bedtime",
        wording: "When do you usually go to bed?",
        help: "Your usual time on a weeknight",
        placeholder: null,
        required: true,
        answerType: "date",
      },
      {
        key: "sleep",
        wording: "How did you sleep last week?",
        help: null,
        placeholder: null,
        required: false,
        answerType: "one_choice",
        choices: [
          { id: "well", label: "Well" },
          { id: "badly", label: "Badly" },
        ],
      },
    ],
    answerSchema: {},
    answering: { as: "anonymous", canSubmit: true, refusal: null },
    sent: [],
    ...overrides,
  };
}

function loaded(read: ContentFormRead) {
  return {
    isPending: false,
    isError: false,
    isFetching: false,
    data: read,
    error: null,
    refetch: vi.fn(),
  };
}

function refused(errorCode: string) {
  return {
    isPending: false,
    isError: true,
    isFetching: false,
    data: undefined,
    error: Object.assign(new Error(errorCode), { errorCode, status: 403 }),
    refetch: vi.fn(),
  };
}

function receipt(
  overrides: Partial<ContentFormReceipt> = {},
): ContentFormReceipt {
  return {
    receiptId: "receipt-1",
    formTitle: "Sleep study intake",
    submittedAt: "2026-11-30T10:00:00.000Z",
    answers: [
      { question: "name", wording: "Name", value: "Ada" },
      {
        question: "bedtime",
        wording: "When do you usually go to bed?",
        value: { start: "2026-11-29", includeTime: false },
      },
    ],
    record: {
      documentId: "doc-1",
      itemId: "item-1",
      urlPath: "/page/doc-1",
      deepLink: "",
    },
    thankYouMessage: "Thanks! We'll email you about your first night.",
    sender: { kind: "anonymous" },
    idempotencyKey: "form-link-key",
    ...overrides,
  };
}

let container: HTMLDivElement;
let root: Root;

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState({}, "", `/form/${TOKEN}`);
  mocks.read.current = loaded(studyForm());
  mocks.draft.current = undefined;
  mocks.session.current = null;
  mocks.help.clear();
  mocks.help.set("bedtime", "Your usual time on a weeknight");
  mocks.callAction.mockReset();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
});

async function show() {
  await act(async () => {
    root.render(<FormLinkPage token={TOKEN} />);
  });
  await act(async () => {
    await vi.dynamicImportSettled();
  });
}

async function reopen() {
  act(() => root.unmount());
  root = createRoot(container);
  await show();
}

function input(id: string) {
  return container.querySelector<HTMLInputElement>(`#form-answer-${id}`);
}

function type(field: HTMLInputElement | null, text: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )?.set?.call(field, text);
    field?.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function button(label: string) {
  return [...container.querySelectorAll("button")].find((candidate) =>
    candidate.textContent.startsWith(label),
  );
}

async function press(label: string) {
  await act(async () => {
    button(label)?.click();
  });
}

function submitCalls() {
  return mocks.callAction.mock.calls.filter(
    ([name]) => name === "submit-content-form",
  );
}

describe("a form's link page", () => {
  it("shows the form's title, page and questions, with choices as rows and each question's help and required state on its field", async () => {
    await show();

    expect(container.querySelector("h1")?.textContent).toBe(
      "Sleep study intake",
    );
    expect(container.textContent).toContain(
      "Thanks for joining the sleep study.",
    );
    const bedtime = input("bedtime");
    expect(bedtime?.type).toBe("date");
    expect(bedtime?.getAttribute("aria-required")).toBe("true");
    expect(bedtime?.getAttribute("aria-describedby")).toBe(
      "form-answer-bedtime-help",
    );
    expect(
      container.querySelector("#form-answer-bedtime-help")?.textContent,
    ).toBe("Your usual time on a weeknight");
    const choices = container.querySelector('[role="radiogroup"]');
    expect(choices?.getAttribute("aria-labelledby")).toBe(
      "form-answer-sleep-label",
    );
    expect(
      [...(choices?.querySelectorAll('[role="radio"]') ?? [])].length,
    ).toBe(2);
    expect(choices?.textContent).toContain("Badly");
  });

  it("keeps answers in this browser when the tab closes and sends nothing until Submit", async () => {
    await show();
    type(input("name"), "Ada");
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>('[role="radio"][value="badly"]')
        ?.click();
    });

    await reopen();

    expect(input("name")?.value).toBe("Ada");
    expect(
      container
        .querySelector('[role="radio"][value="badly"]')
        ?.getAttribute("aria-checked"),
    ).toBe("true");
    expect(submitCalls()).toHaveLength(0);
  });

  it("sends once on a double click, and resends with the same key after a dropped connection, even after a reload", async () => {
    let fail: (error: unknown) => void = () => {};
    mocks.callAction.mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          fail = reject;
        }),
    );
    await show();
    type(input("name"), "Ada");
    type(input("bedtime"), "2026-11-29");
    await act(async () => {
      button("formShare.submit")?.click();
      button("formShare.submit")?.click();
    });
    expect(submitCalls()).toHaveLength(1);
    await act(async () => fail(new TypeError("Failed to fetch")));
    expect(container.textContent).toContain("formShare.connectionDropped");

    await reopen();
    mocks.callAction.mockResolvedValueOnce({
      outcome: "submitted",
      replayed: true,
      message: "",
      receipt: receipt(),
    });
    await press("formShare.submit");

    const sent = submitCalls().map(([, params]) => params);
    const once = {
      link: TOKEN,
      answers: [
        { question: "name", value: "Ada" },
        { question: "bedtime", value: "2026-11-29" },
      ],
    };
    expect(sent).toEqual([
      expect.objectContaining(once),
      expect.objectContaining(once),
    ]);
    expect(new Set(sent.map((params) => JSON.stringify(params))).size).toBe(1);
    expect(container.querySelector("h1")?.textContent).toBe(
      "Thanks! We'll email you about your first night.",
    );
    expect(
      window.localStorage.getItem(`${FORM_LINK_DRAFT_PREFIX}${TOKEN}`),
    ).toBeNull();
  });

  it("shows the collection's own message at each refused question and moves focus to the first", async () => {
    mocks.callAction.mockResolvedValueOnce({
      outcome: "needs_changes",
      message: "Nothing was saved.",
      problems: [
        {
          question: "bedtime",
          wording: "When do you usually go to bed?",
          message:
            'Invalid value for "When do you usually go to bed?"; use a real ISO calendar date.',
        },
        { question: "name", wording: "Name", message: '"Name" is required.' },
      ],
    });
    await show();
    await press("formShare.submit");
    await act(async () => {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });

    expect(
      container.querySelector("#form-answer-name-error")?.textContent,
    ).toBe('"Name" is required.');
    expect(input("name")?.getAttribute("aria-invalid")).toBe("true");
    expect(input("name")?.getAttribute("aria-describedby")).toContain(
      "form-answer-name-error",
    );
    expect(
      container.querySelector("#form-answer-bedtime-error")?.textContent,
    ).toContain("use a real ISO calendar date");
    expect(document.activeElement).toBe(input("name"));
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "formShare.needsChanges",
    );
  });

  it("refuses a flood with a plain message and keeps the answers", async () => {
    mocks.callAction.mockRejectedValueOnce(
      Object.assign(new Error("Too many"), {
        status: 429,
        errorCode: "too_many_submissions",
        details: { retryAfterSeconds: 42 },
      }),
    );
    await show();
    type(input("name"), "Ada");
    await press("formShare.submit");

    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      'formShare.tooManyAnswers {"seconds":42}',
    );
    expect(input("name")?.value).toBe("Ada");
  });

  it("offers to send changed answers as a new answer when the first ones already landed", async () => {
    mocks.callAction
      .mockRejectedValueOnce(
        Object.assign(new Error("conflict"), {
          status: 409,
          errorCode: "idempotency_conflict",
        }),
      )
      .mockResolvedValueOnce({
        outcome: "submitted",
        replayed: false,
        message: "",
        receipt: receipt(),
      });
    await show();
    await press("formShare.submit");
    await press("formShare.sendAsNew");

    const keys = submitCalls().map(
      ([, params]) => (params as { idempotencyKey: string }).idempotencyKey,
    );
    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(2);
  });

  it("tells a signed-out visitor to sign in, and sign-in comes back to the same form", async () => {
    mocks.read.current = refused("sign_in_required");
    await show();

    expect(container.textContent).toContain("formShare.signInRequired");
    expect(button("formShare.signIn")).toBeDefined();
    const signIn = new URL(formLinkSignInHref(), window.location.origin);
    expect(decodeURIComponent(atob(signIn.searchParams.get("c") ?? ""))).toBe(
      `/form/${TOKEN}`,
    );
  });

  it("tells a signed-in person outside the organization why they can't answer", async () => {
    mocks.session.current = { email: "visitor@elsewhere.example" };
    mocks.read.current = refused("organization_only");
    await show();

    expect(container.textContent).toContain("formShare.organizationOnly");
    expect(container.textContent).toContain("visitor@elsewhere.example");
    expect(container.querySelector("input")).toBeNull();
  });

  it("says a rotated or unknown link doesn't work, and shows nothing of a closed form but its title", async () => {
    mocks.read.current = refused("form_not_found");
    await show();
    expect(container.textContent).toContain("formShare.linkBroken");

    mocks.read.current = loaded(
      studyForm({
        answering: {
          as: "anonymous",
          canSubmit: false,
          refusal: { code: "form_closed", message: "closed" },
        },
      }),
    );
    await reopen();
    expect(container.textContent).toContain("formShare.closed");
    expect(button("formShare.submit")).toBeUndefined();
    expect(input("name")).toBeNull();
  });

  it("picks up a signed-in person's answers from another device and saves new ones to their account", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    mocks.session.current = { email: "sam@sleeplab.test" };
    mocks.read.current = loaded(
      studyForm({
        answering: { as: "signed_in", canSubmit: true, refusal: null },
      }),
    );
    mocks.draft.current = {
      isPending: false,
      data: {
        answers: [{ question: "name", value: "Sam, from my laptop" }],
        updatedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      },
    };
    mocks.callAction.mockResolvedValue({});
    await show();

    expect(input("name")?.value).toBe("Sam, from my laptop");
    expect(container.textContent).toContain(
      'formShare.answeringAs {"email":"sam@sleeplab.test"}',
    );
    type(input("bedtime"), "2026-11-28");
    await act(async () => {
      vi.advanceTimersByTime(1_000);
    });
    expect(mocks.callAction).toHaveBeenCalledWith("save-content-form-draft", {
      link: TOKEN,
      answers: [
        { question: "name", value: "Sam, from my laptop" },
        { question: "bedtime", value: "2026-11-28" },
      ],
    });
  });

  it("shows a signed-in person what they sent, with dates as they read them, and only that when the form takes one answer per person", async () => {
    const sent = receipt({
      sender: { kind: "signed_in", email: "sam@sleeplab.test" },
    });
    mocks.session.current = { email: "sam@sleeplab.test" };
    mocks.read.current = loaded(
      studyForm({
        answering: {
          as: "signed_in",
          canSubmit: false,
          refusal: { code: "already_answered", message: "already" },
        },
        sent: [sent],
      }),
    );
    await show();

    expect(container.textContent).toContain("formShare.alreadyAnswered");
    expect(container.textContent).toContain("formShare.whatYouSent");
    expect(container.textContent).toContain("When do you usually go to bed?");
    expect(container.textContent).toContain(
      new Date(2026, 10, 29).toLocaleDateString(undefined, {
        dateStyle: "medium",
      }),
    );
    expect(container.textContent).not.toContain("2026-11-29");
    expect(input("name")).toBeNull();
    expect(button("formShare.submit")).toBeUndefined();
  });
});
