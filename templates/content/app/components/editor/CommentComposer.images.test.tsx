// @vitest-environment happy-dom

import type { CommentImage } from "@shared/comment-images";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  richEditorValue,
  setRichEditorSelection,
  typeRichEditorText,
} from "./comment-composer-test-utils";
import type { MentionEntry } from "./comment-drafts";
import { TestCommentComposer } from "./CommentComposer.fixture";

const uploads = vi.hoisted(() => ({
  finish: [] as Array<(image: CommentImage) => void>,
}));
vi.mock("@/hooks/use-mention-members", () => ({
  useMentionMembers: () => ({ data: [], isError: false, refetch: vi.fn() }),
}));
vi.mock("./comment-images", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./comment-images")>()),
  useCommentImageStorage: () => true,
  uploadCommentImage: () =>
    new Promise<CommentImage>((resolve) => {
      uploads.finish.push(resolve);
    }),
}));

function image(name: string): CommentImage {
  return {
    url: `/api/private-media/${name}`,
    name: `${name}.png`,
    contentType: "image/png",
  };
}

describe("CommentComposer images", () => {
  let container: HTMLDivElement;
  let root: Root;
  const submit = vi.fn();

  function Owner({
    initialImages,
    draftKey,
  }: {
    initialImages: CommentImage[];
    draftKey: string;
  }) {
    const [value, setValue] = useState("Here's what I see");
    const [images, setImages] = useState(initialImages);
    return (
      <TestCommentComposer
        value={value}
        onChange={setValue}
        onSubmit={submit}
        mentions={[]}
        onMentionsChange={vi.fn()}
        images={images}
        onImagesChange={setImages}
        imageDocumentId="doc-1"
        imageDraftKey={draftKey}
      />
    );
  }

  async function render(
    initialImages: CommentImage[] = [],
    draftKey = "draft",
  ) {
    await act(async () =>
      root.render(<Owner initialImages={initialImages} draftKey={draftKey} />),
    );
  }

  function find<T extends HTMLElement>(selector: string): T {
    const element = container.querySelector<T>(selector);
    if (!element) throw new Error(`Nothing matches ${selector}`);
    return element;
  }
  const editor = () => find(".ProseMirror");
  const removeButton = (name: string) =>
    find<HTMLButtonElement>(`[aria-label="Remove image: ${name}.png"]`);
  const pickImage = async (name: string) => {
    const input = find<HTMLInputElement>("[data-review-image-input]");
    Object.defineProperty(input, "files", {
      configurable: true,
      value: [new File([new Uint8Array(3)], name, { type: "image/png" })],
    });
    await act(async () => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
  };
  const finishUpload = async (image: CommentImage) => {
    const finish = uploads.finish.shift();
    if (!finish) throw new Error("The image never started uploading");
    await act(async () => finish(image));
  };
  const pressEnter = () =>
    act(async () => {
      editor().focus();
      editor().dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          cancelable: true,
        }),
      );
    });

  async function renderEdit(body: string, recipients: MentionEntry[]) {
    function EditDraft() {
      const [text, setText] = useState(body);
      const [entries, setEntries] = useState(recipients);
      return (
        <TestCommentComposer
          editing
          t3Agents={false}
          value={text}
          onChange={setText}
          onSubmit={() => submit(text, entries)}
          mentions={entries}
          onMentionsChange={setEntries}
        />
      );
    }
    await act(async () => root.render(<EditDraft />));
  }

  async function clipboard(type: "cut" | "paste", clipboardData: DataTransfer) {
    await act(async () => {
      editor().dispatchEvent(
        new ClipboardEvent(type, {
          clipboardData,
          bubbles: true,
          cancelable: true,
        }),
      );
    });
  }

  it("pastes a mail link into Markdown source without redirecting a namesake", async () => {
    const sam = { name: "Sam", email: "second@example.com" };
    const body = " and @Sam\n\n- [x] done";
    await renderEdit(body, [sam]);
    await setRichEditorSelection(editor(), 0, 0);
    const data = new DataTransfer();
    data.setData(
      "text/html",
      '<p><span data-review-mention label="Sam" email="first@example.com" mailto="first%40example.com"></span></p>',
    );
    await clipboard("paste", data);
    await pressEnter();
    expect(submit).toHaveBeenCalledWith(
      "@[Sam](mailto:first%40example.com)" + body,
      [sam],
    );
  });

  it("keeps the thread when the only T3 chip is cut and pasted back", async () => {
    const agent = {
      kind: "agent" as const,
      name: "Sam",
      model: "codex",
      engine: "t3-code",
      thread: "existing",
    };
    await renderEdit("@Sam please review", [agent]);
    await setRichEditorSelection(editor(), 0, 1);
    const data = new DataTransfer();
    await clipboard("cut", data);
    expect(data.getData("text/html")).toContain("data-review-mention");
    expect(container.querySelector("[data-review-mention-chip]")).toBeNull();
    await clipboard("paste", data);
    await pressEnter();
    expect(submit).toHaveBeenCalledWith("@Sam please review", [agent]);
  });

  it("edits a sentence without losing Markdown images, checklist state, tables or recipients", async () => {
    const body =
      "Before @Sam\n\n![chart](https://example.com/chart.png)\n\n- [x] done\n- [ ] open\n\n| A | B |\n| --- | --- |\n| 1 | 2 |";
    const sam = { name: "Sam", email: "sam@example.com" };
    await renderEdit(body, [sam]);
    await setRichEditorSelection(editor(), 0, 6);
    await typeRichEditorText(editor(), "After");
    await pressEnter();
    expect(submit).toHaveBeenCalledWith(body.replace("Before", "After"), [sam]);
  });

  beforeEach(() => {
    submit.mockClear();
    uploads.finish = [];
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it("edits a saved comment in the shared box and keeps the agent after replacing a namesake", async () => {
    const agent = {
      kind: "agent" as const,
      name: "Sam",
      model: "codex",
      engine: "t3-code",
      thread: "existing",
    };
    function Edit() {
      const [text, setText] = useState("@Sam @Sam");
      const [entries, setEntries] = useState<MentionEntry[]>([
        { name: "Sam", email: "sam@example.com" },
        agent,
      ]);
      return (
        <TestCommentComposer
          editing
          t3Agents={false}
          value={text}
          onChange={setText}
          onSubmit={() => submit(text, entries)}
          mentions={entries}
          onMentionsChange={setEntries}
          ariaLabel="Edit comment"
        />
      );
    }
    await act(async () => root.render(<Edit />));
    expect(find("[data-review-composer-field]").contains(editor())).toBe(true);
    expect(editor().getAttribute("aria-label")).toBe("Edit comment");
    expect(
      container.querySelectorAll("[data-review-mention-chip]"),
    ).toHaveLength(2);
    await setRichEditorSelection(editor(), 0, 1);
    await typeRichEditorText(editor(), "Hi");
    await pressEnter();
    expect(submit).toHaveBeenCalledTimes(1);
    expect(submit).toHaveBeenCalledWith("Hi @Sam", [agent]);
  });

  it("blocks saving the shared edit box until its private image finishes uploading", async () => {
    function Edit() {
      const [images, setImages] = useState<CommentImage[]>([]);
      return (
        <TestCommentComposer
          editing
          t3Agents={false}
          value="Saved caption"
          onChange={vi.fn()}
          onSubmit={() => submit(images)}
          mentions={[]}
          onMentionsChange={vi.fn()}
          images={images}
          onImagesChange={setImages}
          imageDocumentId="doc-1"
        />
      );
    }
    await act(async () => root.render(<Edit />));
    expect(find("[data-review-composer-field]").contains(editor())).toBe(true);
    await pickImage("private.png");
    await pressEnter();
    expect(submit).not.toHaveBeenCalled();
    await finishUpload(image("private"));
    await pressEnter();
    expect(submit).toHaveBeenCalledTimes(1);
    expect(submit).toHaveBeenCalledWith([image("private")]);
  });

  it("hands focus to the next image, then back to the box, as images are removed", async () => {
    await render([image("one"), image("two"), image("three")]);

    await act(async () => removeButton("two").focus());
    await act(async () => removeButton("two").click());
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(removeButton("three")),
    );

    await act(async () => removeButton("three").click());
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(removeButton("one")),
    );

    await act(async () => removeButton("one").click());
    await vi.waitFor(() =>
      expect(editor().contains(document.activeElement)).toBe(true),
    );
    expect(container.querySelector("[data-review-composer-image]")).toBeNull();
  });

  it("keeps the text on Enter while an image uploads, and sends once it's done", async () => {
    await render();
    await pickImage("shot.png");
    expect(uploads.finish).toHaveLength(1);

    await pressEnter();
    expect(submit).not.toHaveBeenCalled();
    expect(richEditorValue(editor())).toBe("Here's what I see");

    await finishUpload(image("shot"));
    await vi.waitFor(() => expect(removeButton("shot").isConnected).toBe(true));
    await pressEnter();
    await vi.waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
  });

  it("forgets an unfinished upload after leaving and returning to a draft", async () => {
    await render([], "first");
    await pickImage("old.png");
    await render([], "second");
    await render([], "first");
    await finishUpload(image("old"));
    expect(container.querySelector("[data-review-composer-image]")).toBeNull();
    await pickImage("new.png");
    await finishUpload(image("new"));
    expect(removeButton("new").isConnected).toBe(true);
  });

  it("leaves an image still uploading off the next comment the box writes", async () => {
    await render([], "first");
    await pickImage("shot.png");
    await render([], "second");
    await finishUpload(image("shot"));

    await pickImage("next.png");
    await finishUpload(image("next"));
    await vi.waitFor(() => expect(removeButton("next").isConnected).toBe(true));
    expect(
      container.querySelector('[aria-label="Remove image: shot.png"]'),
    ).toBeNull();
  });
});
