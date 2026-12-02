// @vitest-environment happy-dom

import type {
  ContentFormRead,
  ContentFormReceipt,
} from "@shared/content-forms";
import { formQuestionBlockRaw } from "@shared/form-question-block";
import { act, useContext } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";

const SLEEP_CHART = vi.hoisted(() => "/api/uploads/sleep-chart.png");

const mocks = vi.hoisted(() => ({
  read: {
    current: undefined as unknown,
  },
  draft: { current: undefined as unknown },
  callAction: vi.fn(),
  session: { current: null as { email: string } | null },
  sessionStatus: { current: null as string | null },
  queries: [] as Array<{ name: string; options: unknown }>,
  params: [] as Array<{ name: string; params: unknown }>,
  invalidate: vi.fn(async () => {}),
  help: new Map<string, string>(),
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, params?: Record<string, unknown>) =>
    params ? `${key} ${JSON.stringify(params)}` : key,
}));
vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: (
    name: string,
    params: unknown,
    options?: { enabled?: boolean },
  ) => {
    mocks.queries.push({ name, options });
    mocks.params.push({ name, params });
    const waiting = { data: undefined, isPending: true, refetch: vi.fn() };
    if (options?.enabled === false) return waiting;
    if (name === "get-content-form") return mocks.read.current;
    if (name === "get-content-form-draft") {
      return {
        refetch: vi.fn(),
        ...(mocks.draft.current ?? { data: null, isPending: false }),
      };
    }
    return waiting;
  },
  callAction: mocks.callAction,
  notifySessionInvalidated: () => mocks.invalidate(),
  useSession: () => ({
    session: mocks.session.current,
    status:
      mocks.sessionStatus.current ??
      (mocks.session.current ? "authenticated" : "unauthenticated"),
    retry: vi.fn(),
  }),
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
  const { useFormMediaSrc } =
    await import("@/components/editor/form-canvas/form-media-links");
  const PageImage = () => (
    <img data-testid="page-image" alt="" src={useFormMediaSrc(SLEEP_CHART)} />
  );
  return {
    VisualEditor: ({ content }: { content: string }) => {
      const fill = useContext(FormCanvasContext);
      if (fill?.mode !== "fill") return null;
      return (
        <>
          <p data-testid="page-body">{content.split("\n")[0]}</p>
          <PageImage />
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

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import {
  FORM_LINK_DRAFT_PREFIX,
  FORM_LINK_SIGN_IN_PREFIX,
} from "./form-link-drafts";
import { FormLinkPage, formLinkSignInHref, FormLinkView } from "./FormLinkPage";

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
    hostIsFormPage: false,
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
    refetch: vi.fn(
      async (): Promise<{ isError: boolean; error: unknown }> => ({
        isError: false,
        error: null,
      }),
    ),
  };
}

function refused(errorCode: string) {
  return {
    isPending: false,
    isError: true,
    isFetching: false,
    data: undefined,
    error: Object.assign(new Error(errorCode), { errorCode, status: 403 }),
    refetch: vi.fn(
      async (): Promise<{ isError: boolean; error: unknown }> => ({
        isError: false,
        error: null,
      }),
    ),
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
  mocks.sessionStatus.current = null;
  mocks.queries.length = 0;
  mocks.params.length = 0;
  mocks.invalidate.mockReset();
  mocks.invalidate.mockResolvedValue(undefined);
  window.sessionStorage.clear();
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
  return container.querySelector<HTMLInputElement>(`[id$="form-answer-${id}"]`);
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
    expect(
      document.getElementById(bedtime?.getAttribute("aria-describedby") ?? "")
        ?.textContent,
    ).toBe("Your usual time on a weeknight");
    const choices = container.querySelector('[role="radiogroup"]');
    expect(
      document.getElementById(choices?.getAttribute("aria-labelledby") ?? "")
        ?.textContent,
    ).toContain("How did you sleep last week?");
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
      window.localStorage.getItem(
        `${FORM_LINK_DRAFT_PREFIX}${TOKEN}:signed-out`,
      ),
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
      container.querySelector('[id$="form-answer-name-error"]')?.textContent,
    ).toBe('"Name" is required.');
    expect(input("name")?.getAttribute("aria-invalid")).toBe("true");
    expect(input("name")?.getAttribute("aria-describedby")).toContain(
      `${input("name")?.id}-error`,
    );
    expect(
      container.querySelector('[id$="form-answer-bedtime-error"]')?.textContent,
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
      answeringAs: "sam@sleeplab.test",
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

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

function signedInForm(overrides: Partial<ContentFormRead> = {}) {
  return loaded(
    studyForm({
      answering: { as: "signed_in", canSubmit: true, refusal: null },
      ...overrides,
    }),
  );
}

function callNames() {
  return mocks.callAction.mock.calls.map(([name]) => name as string);
}

describe("who a form's link page answers as", () => {
  it("restores nothing and reads nothing until it knows who is signed in", async () => {
    window.localStorage.setItem(
      `${FORM_LINK_DRAFT_PREFIX}${TOKEN}:signed-out`,
      JSON.stringify({
        answers: { name: "Ada" },
        idempotencyKey: "form-link-0000000000000000",
        updatedAt: new Date().toISOString(),
      }),
    );
    mocks.sessionStatus.current = "loading";
    await show();

    expect(input("name")).toBeNull();
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(mocks.queries).toContainEqual({
      name: "get-content-form",
      options: expect.objectContaining({
        enabled: false,
        queryKeyScope: ["signed-out"],
      }),
    });
  });

  it("never shows or sends one account's answers to the next account signed in to the same tab", async () => {
    mocks.session.current = { email: "sam@sleeplab.test" };
    mocks.read.current = signedInForm();
    mocks.callAction.mockResolvedValue({});
    await show();
    type(input("name"), "Sam Reyes");

    mocks.session.current = { email: "riley@sleeplab.test" };
    await show();

    expect(mocks.queries).toContainEqual({
      name: "get-content-form",
      options: expect.objectContaining({
        queryKeyScope: ["account:riley@sleeplab.test"],
      }),
    });
    expect(input("name")?.value).toBe("");
    expect(container.textContent).toContain(
      'formShare.answeringAs {"email":"riley@sleeplab.test"}',
    );
    mocks.callAction.mockResolvedValueOnce({
      outcome: "submitted",
      replayed: false,
      message: "",
      receipt: receipt(),
    });
    await press("formShare.submit");
    expect(JSON.stringify(submitCalls())).not.toContain("Sam Reyes");
  });

  it("brings back what someone typed signed out when they sign in from the link page, and then forgets the signed-out copy", async () => {
    const assign = vi
      .spyOn(window.location, "assign")
      .mockImplementation(() => {});
    mocks.callAction.mockRejectedValueOnce(
      Object.assign(new Error("Sign in"), {
        status: 401,
        errorCode: "sign_in_required",
      }),
    );
    await show();
    type(input("name"), "Typed before signing in");
    await press("formShare.submit");
    await press("formShare.signIn");
    expect(assign).toHaveBeenCalled();
    expect(
      window.sessionStorage.getItem(`${FORM_LINK_SIGN_IN_PREFIX}${TOKEN}`),
    ).not.toBeNull();

    mocks.session.current = { email: "sam@sleeplab.test" };
    mocks.read.current = signedInForm();
    await reopen();

    expect(input("name")?.value).toBe("Typed before signing in");
    expect(
      window.localStorage.getItem(
        `${FORM_LINK_DRAFT_PREFIX}${TOKEN}:signed-out`,
      ),
    ).toBeNull();
    assign.mockRestore();
  });
});

describe("sending a form's answers", () => {
  it("resends an untouched restored draft with the same key after a reload, so a dropped response makes one record", async () => {
    mocks.session.current = { email: "sam@sleeplab.test" };
    mocks.read.current = signedInForm();
    mocks.draft.current = {
      isPending: false,
      data: {
        answers: [
          { question: "name", value: "Sam, from my laptop" },
          { question: "bedtime", value: "2026-11-28" },
        ],
        updatedAt: new Date(Date.now() - 60_000).toISOString(),
        expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      },
    };
    mocks.callAction.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await show();
    await press("formShare.submit");
    expect(container.textContent).toContain("formShare.connectionDropped");

    mocks.draft.current = { isPending: false, data: null };
    mocks.callAction.mockResolvedValueOnce({
      outcome: "submitted",
      replayed: true,
      message: "",
      receipt: receipt(),
    });
    await reopen();
    await press("formShare.submit");

    const sent = submitCalls().map(([, params]) => params);
    expect(sent).toHaveLength(2);
    expect(sent[1]).toEqual(sent[0]);
    expect(sent[0]).toMatchObject({
      answers: [
        { question: "name", value: "Sam, from my laptop" },
        { question: "bedtime", value: "2026-11-28" },
      ],
    });
  });

  it("saves a draft one request at a time and sends Submit only after the last save lands", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    mocks.session.current = { email: "sam@sleeplab.test" };
    mocks.read.current = signedInForm();
    const saves: Array<ReturnType<typeof deferred<unknown>>> = [];
    mocks.callAction.mockImplementation((name: string) => {
      if (name !== "save-content-form-draft") {
        return Promise.resolve({
          outcome: "submitted",
          replayed: false,
          message: "",
          receipt: receipt(),
        });
      }
      const save = deferred<unknown>();
      saves.push(save);
      return save.promise;
    });
    await show();

    type(input("name"), "S");
    await act(async () => {
      vi.advanceTimersByTime(1_000);
    });
    type(input("name"), "Sam");
    await act(async () => {
      vi.advanceTimersByTime(1_000);
    });
    expect(callNames()).toEqual(["save-content-form-draft"]);

    type(input("name"), "Sam Reyes");
    await act(async () => {
      button("formShare.submit")?.click();
    });
    expect(callNames()).toEqual(["save-content-form-draft"]);

    await act(async () => saves[0]?.resolve({}));
    expect(callNames()).toEqual([
      "save-content-form-draft",
      "save-content-form-draft",
    ]);
    expect(mocks.callAction.mock.calls[1]?.[1]).toMatchObject({
      answers: [{ question: "name", value: "Sam Reyes" }],
    });

    await act(async () => saves[1]?.resolve({}));
    await act(async () => {
      vi.advanceTimersByTime(5_000);
    });
    expect(callNames()).toEqual([
      "save-content-form-draft",
      "save-content-form-draft",
      "submit-content-form",
    ]);
  });

  it("holds the answers still while a submission is on its way", async () => {
    const submitted = deferred<unknown>();
    mocks.callAction.mockReturnValueOnce(submitted.promise);
    await show();
    type(input("name"), "Ada");
    await act(async () => {
      button("formShare.submit")?.click();
    });

    expect(
      container.querySelector(".form-canvas--fill")?.hasAttribute("inert"),
    ).toBe(true);
    type(input("name"), "Ada Lovelace");
    expect(submitCalls()).toHaveLength(1);
    expect(
      JSON.parse(
        window.localStorage.getItem(
          `${FORM_LINK_DRAFT_PREFIX}${TOKEN}:signed-out`,
        ) ?? "{}",
      ),
    ).toMatchObject({ answers: { name: "Ada" } });

    await act(async () =>
      submitted.resolve({
        outcome: "needs_changes",
        message: "",
        problems: [],
      }),
    );
    expect(input("name")?.value).toBe("Ada");
  });

  it("asks a form with no page its questions in order, and sends them", async () => {
    mocks.read.current = loaded(studyForm({ canvas: null }));
    mocks.callAction.mockResolvedValueOnce({
      outcome: "submitted",
      replayed: false,
      message: "",
      receipt: receipt(),
    });
    await show();

    expect(
      [...container.querySelectorAll("[data-form-question]")].map(
        (question) => (question as HTMLElement).dataset.formQuestion,
      ),
    ).toEqual(["name", "bedtime", "sleep"]);
    expect(container.textContent).not.toContain("formShare.cantAnswer");
    type(input("name"), "Ada");
    type(input("bedtime"), "2026-11-29");
    await press("formShare.submit");

    expect(submitCalls()[0]?.[1]).toMatchObject({
      answers: [
        { question: "name", value: "Ada" },
        { question: "bedtime", value: "2026-11-29" },
      ],
    });
  });

  it("forgets this browser's answers when the form says they already answered", async () => {
    const key = `${FORM_LINK_DRAFT_PREFIX}${TOKEN}:account:sam@sleeplab.test`;
    window.localStorage.setItem(
      key,
      JSON.stringify({
        answers: { name: "Sam" },
        idempotencyKey: "form-link-0000000000000000",
        updatedAt: new Date().toISOString(),
      }),
    );
    mocks.session.current = { email: "sam@sleeplab.test" };
    mocks.read.current = signedInForm({
      answering: {
        as: "signed_in",
        canSubmit: false,
        refusal: { code: "already_answered", message: "already" },
      },
      sent: [
        receipt({ sender: { kind: "signed_in", email: "sam@sleeplab.test" } }),
      ],
    });
    await show();

    expect(container.textContent).toContain("formShare.alreadyAnswered");
    expect(window.localStorage.getItem(key)).toBeNull();
  });
});

function senderChanged() {
  return Object.assign(new Error("sender changed"), {
    status: 409,
    errorCode: "sender_changed",
  });
}

function alertText() {
  return [...container.querySelectorAll('[role="alert"]')]
    .map((alert) => alert.textContent)
    .join(" ");
}

describe("when who's answering changes under the page", () => {
  it("sends nothing as the person when the form starts recording who they are, and keeps their answers", async () => {
    mocks.session.current = { email: "sam@sleeplab.test" };
    mocks.callAction.mockRejectedValueOnce(senderChanged());
    mocks.invalidate.mockImplementation(async () => {
      mocks.read.current = signedInForm();
    });
    await show();
    expect(container.textContent).toContain(
      "formShare.answeringAnonymouslySignedIn",
    );
    type(input("name"), "Sam");
    type(input("bedtime"), "2026-11-29");
    await press("formShare.submit");

    expect(submitCalls()[0]?.[1]).toMatchObject({ answeringAs: "anonymous" });
    expect(mocks.invalidate).toHaveBeenCalledTimes(1);
    expect(alertText()).toContain("formShare.nowRecordsYou");
    expect(input("name")?.value).toBe("Sam");
    expect(container.textContent).toContain(
      'formShare.answeringAs {"email":"sam@sleeplab.test"}',
    );
    expect(submitCalls()).toHaveLength(1);

    mocks.callAction.mockResolvedValueOnce({
      outcome: "submitted",
      replayed: false,
      message: "",
      receipt: receipt({
        sender: { kind: "signed_in", email: "sam@sleeplab.test" },
      }),
    });
    await press("formShare.submit");
    const [first, second] = submitCalls().map(
      ([, params]) => params as Record<string, unknown>,
    );
    expect(second).toEqual({ ...first, answeringAs: "sam@sleeplab.test" });
  });

  it("saves and sends nothing for an account signed in under it, and keeps the first account's answers in this browser", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    mocks.session.current = { email: "sam@sleeplab.test" };
    mocks.read.current = signedInForm();
    mocks.callAction.mockRejectedValue(senderChanged());
    mocks.invalidate.mockImplementation(async () => {
      mocks.session.current = { email: "riley@sleeplab.test" };
    });
    await show();
    type(input("name"), "Sam's answer");
    await act(async () => {
      vi.advanceTimersByTime(1_000);
    });
    await act(async () => {
      vi.advanceTimersByTime(1_000);
    });

    expect(mocks.callAction.mock.calls).toEqual([
      [
        "save-content-form-draft",
        expect.objectContaining({ answeringAs: "sam@sleeplab.test" }),
      ],
    ]);
    expect(mocks.invalidate).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain(
      'formShare.answeringAs {"email":"riley@sleeplab.test"}',
    );
    expect(input("name")?.value).toBe("");
    expect(alertText()).toContain("formShare.answeringChanged");
    expect(
      JSON.parse(
        window.localStorage.getItem(
          `${FORM_LINK_DRAFT_PREFIX}${TOKEN}:account:sam@sleeplab.test`,
        ) ?? "{}",
      ),
    ).toMatchObject({ answers: { name: "Sam's answer" } });
    const reads = mocks.params.filter(
      ({ name }) => name === "get-content-form",
    );
    expect(reads[reads.length - 1]).toMatchObject({
      params: { answeringAs: "riley@sleeplab.test" },
    });
  });

  it("reads the form again as whoever is signed in when its read names someone else", async () => {
    mocks.session.current = { email: "sam@sleeplab.test" };
    mocks.read.current = refused("sender_changed");
    mocks.invalidate.mockImplementation(async () => {
      mocks.session.current = { email: "riley@sleeplab.test" };
      mocks.read.current = signedInForm();
    });
    await show();
    await act(async () => {});

    expect(mocks.params).toContainEqual({
      name: "get-content-form",
      params: { link: TOKEN, answeringAs: "sam@sleeplab.test" },
    });
    expect(mocks.invalidate).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain(
      'formShare.answeringAs {"email":"riley@sleeplab.test"}',
    );
  });
});

describe("a send whose outcome isn't known", () => {
  it("retries the exact answers it sent after the editor removes an answered question, so one record is made", async () => {
    mocks.callAction.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await show();
    type(input("name"), "Ada");
    type(input("bedtime"), "2026-11-29");
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>('[role="radio"][value="badly"]')
        ?.click();
    });
    await press("formShare.submit");
    expect(alertText()).toContain("formShare.connectionDropped");

    const form = studyForm();
    mocks.read.current = loaded(
      studyForm({
        canvas: form.canvas?.split("\n").slice(0, 3).join("\n") ?? null,
        questions: form.questions.filter(({ key }) => key !== "sleep"),
      }),
    );
    mocks.callAction.mockResolvedValueOnce({
      outcome: "submitted",
      replayed: true,
      message: "",
      receipt: receipt(),
    });
    await reopen();

    expect(input("sleep")).toBeNull();
    expect(alertText()).toContain("formShare.connectionDropped");
    expect(
      container.querySelector(".form-canvas--fill")?.hasAttribute("inert"),
    ).toBe(true);
    await press("formShare.retry");

    const [first, retried] = submitCalls().map(([, params]) => params);
    expect(retried).toEqual(first);
    expect(retried).toMatchObject({
      answers: expect.arrayContaining([{ question: "sleep", value: "badly" }]),
    });
    expect(container.querySelector("h1")?.textContent).toBe(
      "Thanks! We'll email you about your first night.",
    );
  });
});

describe("a second device's first visit", () => {
  it("holds Submit until the answers saved to the account have loaded", async () => {
    mocks.session.current = { email: "sam@sleeplab.test" };
    mocks.read.current = signedInForm();
    mocks.draft.current = { isPending: true, data: undefined };
    mocks.callAction.mockResolvedValue({
      outcome: "submitted",
      replayed: false,
      message: "",
      receipt: receipt(),
    });
    await show();

    expect(button("formShare.submit")?.disabled).toBe(true);
    expect(container.textContent).toContain("formShare.loadingSaved");
    await act(async () => {
      container.querySelector("form")?.requestSubmit();
    });
    expect(submitCalls()).toHaveLength(0);

    mocks.draft.current = {
      isPending: false,
      data: {
        answers: [{ question: "name", value: "Sam, from my laptop" }],
        updatedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      },
    };
    await show();
    expect(input("name")?.value).toBe("Sam, from my laptop");
    await press("formShare.submit");
    expect(submitCalls()[0]?.[1]).toMatchObject({
      answers: [{ question: "name", value: "Sam, from my laptop" }],
    });
  });

  it("says when the saved answers can't load, and sends only after the person chooses to go on", async () => {
    mocks.session.current = { email: "sam@sleeplab.test" };
    mocks.read.current = signedInForm();
    const refetch = vi.fn();
    mocks.draft.current = {
      isPending: false,
      isError: true,
      data: undefined,
      error: Object.assign(new Error("down"), { status: 503 }),
      refetch,
    };
    mocks.callAction.mockResolvedValue({
      outcome: "submitted",
      replayed: false,
      message: "",
      receipt: receipt(),
    });
    await show();

    expect(alertText()).toContain("formShare.draftLoadFailed");
    expect(button("formShare.submit")?.disabled).toBe(true);
    await press("formShare.retry");
    expect(refetch).toHaveBeenCalled();

    await press("formShare.continueWithShown");
    expect(button("formShare.submit")?.disabled).toBe(false);
    await press("formShare.submit");
    expect(submitCalls()).toHaveLength(1);
  });
});

describe("a form shown inline on another page", () => {
  async function showInline(
    options: {
      unreadable?: (code: string) => React.ReactNode;
      token?: string;
      host?: { documentId: string; formPage: React.ReactNode };
      laterCopy?: React.ReactNode;
    } = {},
  ) {
    await act(async () => {
      root.render(
        <FormLinkView
          token={options.token ?? TOKEN}
          layout="inline"
          unreadable={options.unreadable}
          controls={<button type="button">Share form</button>}
          host={options.host}
          laterCopy={options.laterCopy}
        />,
      );
    });
    await act(async () => {
      await vi.dynamicImportSettled();
    });
  }

  it("sits in the page as a section named by the form, under its own heading, and leaves the page's title alone", async () => {
    document.title = "Sleep study: project page";
    await showInline();
    const section = container.querySelector(
      "section[data-content-form-inline]",
    );
    expect(section?.getAttribute("aria-label")).toBe("Sleep study intake");
    expect(container.querySelector("h1")).toBeNull();
    expect(container.querySelector("h2")?.textContent).toBe(
      "Sleep study intake",
    );
    expect(button("Share form")).toBeDefined();
    expect(document.title).toBe("Sleep study: project page");
  });

  it("leaves the page's own text alone when a dialog opens over it", async () => {
    await act(async () => {
      root.render(
        <>
          <div data-testid="page">
            <p>Recruits answer the intake form below.</p>
            <FormLinkView
              token={TOKEN}
              layout="inline"
              controls={<button type="button">Share form</button>}
            />
            <p>Week 1: participants keep a sleep diary.</p>
          </div>
          <AlertDialog open>
            <AlertDialogContent>
              <AlertDialogTitle>Make a new link?</AlertDialogTitle>
              <AlertDialogDescription>
                The old link stops working.
              </AlertDialogDescription>
            </AlertDialogContent>
          </AlertDialog>
        </>,
      );
    });
    await act(async () => {
      await vi.dynamicImportSettled();
    });

    expect(input("name")).not.toBeNull();
    expect(document.querySelector('[role="alertdialog"]')).not.toBeNull();
    expect(
      container.querySelectorAll('[data-testid="page"] [data-aria-hidden]'),
    ).toHaveLength(0);
    expect(
      [...container.querySelectorAll('[data-testid="page"] > p')].map(
        (paragraph) => paragraph.getAttribute("aria-hidden"),
      ),
    ).toEqual([null, null]);
  });

  it("shows a later copy's notice in place of the form, but the page's own notice when the link no longer opens a form", async () => {
    const laterCopy = <p data-testid="later-copy">already on this page</p>;
    await showInline({ laterCopy });
    expect(container.textContent).toBe("already on this page");
    expect(input("name")).toBeNull();

    act(() => root.unmount());
    root = createRoot(container);
    mocks.read.current = refused("form_not_found");
    await showInline({
      laterCopy,
      unreadable: (code) => <p data-testid="explained">{code}</p>,
    });
    expect(container.textContent).toBe("form_not_found");
  });

  it("lets the page explain a link that no longer opens a form", async () => {
    mocks.read.current = refused("form_not_found");
    await showInline({
      unreadable: (code) => <p data-testid="explained">{code}</p>,
    });
    expect(
      container.querySelector('[data-testid="explained"]')?.textContent,
    ).toBe("form_not_found");
  });

  it("starts clean when its block is relinked to another form, sending nothing typed for the old one", async () => {
    const relinked = "ZyXwVuTsRqPoNmLkJiHgFeDc";
    mocks.callAction.mockResolvedValue({
      outcome: "submitted",
      replayed: false,
      message: "",
      receipt: receipt(),
    });
    await showInline();
    type(input("name"), "Ada");
    type(input("bedtime"), "2026-11-29");

    await showInline({ token: relinked });

    expect(input("name")?.value).toBe("");
    const reads = mocks.params.filter(
      ({ name }) => name === "get-content-form",
    );
    expect(reads.pop()?.params).toMatchObject({ link: relinked });
    type(input("name"), "Grace");
    type(input("bedtime"), "2026-11-30");
    await press("formShare.submit");
    const sent = submitCalls();
    expect(sent).toEqual([
      ["submit-content-form", expect.objectContaining({ link: relinked })],
    ]);
    expect(JSON.stringify(sent)).not.toContain("Ada");
  });

  it("asks the form whether the page it's on is the form's own page, and shows the page's notice there instead of the form", async () => {
    mocks.read.current = loaded(studyForm({ hostIsFormPage: true }));
    await showInline({
      host: {
        documentId: "form-page-1",
        formPage: <p data-testid="own-page">on its own page</p>,
      },
    });

    expect(
      mocks.params.find(({ name }) => name === "get-content-form")?.params,
    ).toMatchObject({ link: TOKEN, hostDocumentId: "form-page-1" });
    expect(container.textContent).toBe("on its own page");
    expect(input("name")).toBeNull();
  });

  it("reads the form again before its private images' links expire, so a page left open keeps its images", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const read = loaded(
      studyForm({
        media: {
          expiresAt: new Date(Date.now() + 60 * 60_000).toISOString(),
          links: [],
        },
      }),
    );
    mocks.read.current = read;
    await showInline();

    await act(async () => {
      vi.advanceTimersByTime(54 * 60_000);
    });
    expect(read.refetch).not.toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(60_000);
    });
    expect(read.refetch).toHaveBeenCalledOnce();
  });

  it("keeps the form and what's typed when reading it again fails, lets a Submit on its way finish once, and tries again later", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const read = loaded(
      studyForm({
        media: {
          expiresAt: new Date(Date.now() + 60 * 60_000).toISOString(),
          links: [],
        },
      }),
    );
    const unavailable = Object.assign(new Error("Service unavailable"), {
      status: 503,
    });
    read.refetch.mockImplementation(async () => {
      mocks.read.current = {
        ...read,
        isError: true,
        error: unavailable,
      };
      return { isError: true, error: unavailable };
    });
    mocks.read.current = read;
    const submitted = deferred<unknown>();
    mocks.callAction.mockReturnValueOnce(submitted.promise);
    await showInline();
    type(input("name"), "Ada");
    type(input("bedtime"), "2026-11-29");
    await act(async () => {
      button("formShare.submit")?.click();
    });

    await act(async () => {
      vi.advanceTimersByTime(55 * 60_000);
    });
    await showInline();

    expect(read.refetch).toHaveBeenCalledOnce();
    expect(input("name")?.value).toBe("Ada");
    await act(async () =>
      submitted.resolve({
        outcome: "submitted",
        replayed: false,
        message: "",
        receipt: receipt(),
      }),
    );
    expect(submitCalls()).toHaveLength(1);
    expect(container.textContent).toContain(
      "Thanks! We'll email you about your first night.",
    );
    const readsBeforeRetry = read.refetch.mock.calls.length;
    await act(async () => {
      vi.advanceTimersByTime(14_000);
    });
    expect(read.refetch).toHaveBeenCalledTimes(readsBeforeRetry);
    await act(async () => {
      vi.advanceTimersByTime(1_000);
    });
    expect(read.refetch).toHaveBeenCalledTimes(readsBeforeRetry + 1);
  });

  it("shows the page's notice once reading the form again says its link was replaced, and stops reading it", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const read = loaded(
      studyForm({
        media: {
          expiresAt: new Date(Date.now() + 60 * 60_000).toISOString(),
          links: [],
        },
      }),
    );
    const replaced = refused("form_not_found");
    read.refetch.mockImplementation(async () => {
      mocks.read.current = { ...replaced, refetch: read.refetch };
      return { isError: true, error: replaced.error };
    });
    mocks.read.current = read;
    const unreadable = (code: string) => <p data-testid="explained">{code}</p>;
    await showInline({ unreadable });

    await act(async () => {
      vi.advanceTimersByTime(55 * 60_000);
    });
    await showInline({ unreadable });
    await act(async () => {
      vi.advanceTimersByTime(10 * 60_000);
    });

    expect(
      container.querySelector('[data-testid="explained"]')?.textContent,
    ).toBe("form_not_found");
    expect(input("name")).toBeNull();
    expect(read.refetch).toHaveBeenCalledOnce();
  });

  it("swaps in new image links without redrawing the page, so focus and the caret stay in the field", async () => {
    const canvas = [
      `![Sleep chart](${SLEEP_CHART})`,
      studyForm().canvas ?? "",
    ].join("\n");
    mocks.read.current = loaded(
      studyForm({
        canvas,
        media: {
          expiresAt: new Date(Date.now() + 60 * 60_000).toISOString(),
          links: [{ src: SLEEP_CHART, url: "https://media.example/first" }],
        },
      }),
    );
    await showInline();
    const name = input("name");
    type(name, "Ada");
    act(() => {
      name?.focus();
      name?.setSelectionRange(1, 1);
    });

    mocks.read.current = loaded(
      studyForm({
        canvas,
        media: {
          expiresAt: new Date(Date.now() + 120 * 60_000).toISOString(),
          links: [{ src: SLEEP_CHART, url: "https://media.example/second" }],
        },
      }),
    );
    await showInline();

    expect(
      container
        .querySelector('[data-testid="page-image"]')
        ?.getAttribute("src"),
    ).toBe("https://media.example/second");
    expect(input("name")).toBe(name);
    expect(document.activeElement).toBe(name);
    expect(name?.selectionStart).toBe(1);
    expect(name?.value).toBe("Ada");
  });

  it("moves focus to the thank-you message once it's on screen, however late the page draws it", async () => {
    const frames = vi
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((frame) => {
        frame(0);
        return 0;
      });
    onTestFinished(() => frames.mockRestore());
    mocks.callAction.mockResolvedValueOnce({
      outcome: "submitted",
      replayed: false,
      message: "",
      receipt: receipt(),
    });
    await showInline();
    type(input("name"), "Ada");
    type(input("bedtime"), "2026-11-29");
    await press("formShare.submit");

    expect(document.activeElement?.textContent).toBe(
      "Thanks! We'll email you about your first night.",
    );
    expect(document.activeElement?.tagName).toBe("H2");
  });
});
