// @vitest-environment happy-dom

import type { ReviewMention } from "@agent-native/core/review/types";
import type { Editor } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";
import { act, createRef, useState, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ReviewCommentImage } from "./review-comment-images.js";
import {
  ReviewCommentComposer,
  type ReviewCommentComposerHandle,
} from "./ReviewCommentComposer.js";

vi.mock("@agent-native/core/client/use-avatar", () => ({
  useAvatarUrl: () => null,
}));

const alice = { label: "Alice", email: "alice@example.com" };
const bob = { label: "Bob", email: "bob@example.com" };
const claude = {
  label: "Claude Sonnet 5.5",
  email: null,
  id: "agent:claude:claude-sonnet-5.5",
  description: "Anthropic",
};

describe("ReviewCommentComposer", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  async function render(node: React.ReactNode) {
    await act(async () => root.render(node));
    await act(async () => {});
  }

  function editorDom(): HTMLElement & { editor: Editor } {
    const dom = container.querySelector<HTMLElement & { editor: Editor }>(
      ".ProseMirror",
    );
    if (!dom) throw new Error("editor not mounted");
    return dom;
  }

  function typeText(text: string) {
    act(() => {
      const { state, view } = editorDom().editor;
      view.dispatch(state.tr.insertText(text));
    });
  }

  function placeCaret(position: number, to = position) {
    act(() => {
      editorDom().editor.commands.setTextSelection({ from: position, to });
    });
  }

  function keydown(key: string, init: KeyboardEventInit = {}) {
    const event = new KeyboardEvent("keydown", {
      key,
      bubbles: true,
      cancelable: true,
      ...init,
    });
    act(() => {
      editorDom().dispatchEvent(event);
    });
    return event;
  }

  function mentionOptionElements() {
    return Array.from(
      document.querySelectorAll<HTMLElement>('[role="option"]'),
    );
  }

  function mentionOptionLabels() {
    return mentionOptionElements().map((item) => item.textContent ?? "");
  }

  function mentionOption(name: string) {
    const option = mentionOptionElements().find((item) =>
      item.textContent?.includes(name),
    );
    if (!option) throw new Error(`no mention option for ${name}`);
    return option;
  }

  function mentionListbox() {
    return document.querySelector<HTMLElement>('[role="listbox"]');
  }

  function liveRegion() {
    const region = container.querySelector<HTMLElement>('[role="status"]');
    if (!region) throw new Error("live region not mounted");
    return region;
  }

  function focusEditor() {
    act(() => {
      editorDom().editor.view.focus();
    });
    expect(document.activeElement).toBe(editorDom());
  }

  function Harness(
    props: Partial<ComponentProps<typeof ReviewCommentComposer>> & {
      initialValue?: string;
      initialMentions?: ReviewMention[];
      onState?: (state: { value: string; mentions: ReviewMention[] }) => void;
    },
  ) {
    const { initialValue = "", initialMentions = [], onState, ...rest } = props;
    const [value, setValue] = useState(initialValue);
    const [mentions, setMentions] = useState<ReviewMention[]>(initialMentions);
    onState?.({ value, mentions });
    return (
      <ReviewCommentComposer
        value={value}
        onChange={setValue}
        mentions={mentions}
        onMentionsChange={setMentions}
        mentionOptions={[alice, bob]}
        onSubmit={() => {}}
        {...rest}
      />
    );
  }

  it("renders a rich editor instead of a textarea", async () => {
    await render(
      <ReviewCommentComposer
        value=""
        onChange={() => {}}
        onSubmit={() => {}}
        placeholder="Write something"
        textareaProps={{ "data-review-reply-input": true }}
      />,
    );
    expect(container.querySelector("textarea")).toBeNull();
    const dom = editorDom();
    expect(dom.getAttribute("role")).toBe("textbox");
    expect(dom.getAttribute("aria-label")).toBe("Write something");
    expect(dom.hasAttribute("data-review-reply-input")).toBe(true);
    expect(
      container
        .querySelector("p.is-editor-empty")
        ?.getAttribute("data-placeholder"),
    ).toBe("Write something");
  });

  it("shows the placeholder again once a sent comment clears the box", async () => {
    const props = {
      onChange: () => {},
      onSubmit: () => {},
      placeholder: "Reply",
    };
    await render(<ReviewCommentComposer {...props} value={"- one\n- two"} />);
    await render(<ReviewCommentComposer {...props} value="" />);
    expect(
      editorDom()
        .querySelector(":scope > p.is-empty:only-child")
        ?.getAttribute("data-placeholder"),
    ).toBe("Reply");
  });

  it("keeps the reply variant collapsed until it is focused", async () => {
    await render(
      <ReviewCommentComposer
        variant="reply"
        value=""
        onChange={() => {}}
        onSubmit={() => {}}
        showCommentTools
        mentionOptions={[alice]}
      />,
    );
    const field = container.querySelector("[data-review-composer-field]");
    expect(field?.hasAttribute("data-expanded")).toBe(false);
    expect(container.querySelector("[data-review-comment-tools]")).toBeNull();
    expect(
      container
        .querySelector("p.is-editor-empty")
        ?.getAttribute("data-placeholder"),
    ).toBe("Reply");
    const collapsedSend = container.querySelector<HTMLButtonElement>(
      'button[type="submit"]',
    );
    expect(collapsedSend?.disabled).toBe(true);

    act(() => {
      editorDom().dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    });
    expect(field?.hasAttribute("data-expanded")).toBe(true);
    expect(
      container.querySelector(
        '[data-review-comment-tools] [aria-label="Add emoji"]',
      ),
    ).not.toBeNull();
    expect(
      container.querySelector(
        '[data-review-comment-tools] [aria-label="Mention someone"]',
      ),
    ).not.toBeNull();
  });

  it("keeps the reply variant expanded until a press outside it has finished", async () => {
    await render(
      <ReviewCommentComposer
        variant="reply"
        value=""
        onChange={() => {}}
        onSubmit={() => {}}
      />,
    );
    const field = container.querySelector("[data-review-composer-field]");
    const dispatchFocus = (type: "focusin" | "focusout") =>
      act(() => {
        editorDom().dispatchEvent(new FocusEvent(type, { bubbles: true }));
      });
    const press = (type: "pointerdown" | "pointerup") =>
      act(() => {
        document.body.dispatchEvent(new Event(type, { bubbles: true }));
      });

    dispatchFocus("focusin");
    expect(field?.hasAttribute("data-expanded")).toBe(true);

    vi.useFakeTimers();
    try {
      press("pointerdown");
      dispatchFocus("focusout");
      expect(field?.hasAttribute("data-expanded")).toBe(true);

      press("pointerup");
      expect(field?.hasAttribute("data-expanded")).toBe(true);

      act(() => {
        vi.runOnlyPendingTimers();
      });
      expect(field?.hasAttribute("data-expanded")).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("stays expanded while the reply has content", async () => {
    await render(
      <ReviewCommentComposer
        variant="reply"
        value="Already typed"
        onChange={() => {}}
        onSubmit={() => {}}
      />,
    );
    expect(
      container
        .querySelector("[data-review-composer-field]")
        ?.hasAttribute("data-expanded"),
    ).toBe(true);
  });

  it("disables send until there is content", async () => {
    await render(
      <ReviewCommentComposer
        value=""
        onChange={() => {}}
        onSubmit={() => {}}
      />,
    );
    expect(
      container.querySelector<HTMLButtonElement>('button[type="submit"]')
        ?.disabled,
    ).toBe(true);
    await render(
      <ReviewCommentComposer
        value="Looks good"
        onChange={() => {}}
        onSubmit={() => {}}
      />,
    );
    expect(
      container.querySelector<HTMLButtonElement>('button[type="submit"]')
        ?.disabled,
    ).toBe(false);
  });

  it("holds send back while submitDisabled, leaving the box editable", async () => {
    const onSubmit = vi.fn();
    await render(
      <Harness initialValue="Hello" onSubmit={onSubmit} submitDisabled />,
    );
    expect(
      container.querySelector<HTMLButtonElement>('button[type="submit"]')
        ?.disabled,
    ).toBe(true);
    expect(editorDom().getAttribute("contenteditable")).toBe("true");
    keydown("Enter");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("can expose only a dedicated agent action", async () => {
    const onSubmit = vi.fn();
    await render(
      <ReviewCommentComposer
        value="Make the heading concise"
        onChange={() => {}}
        onSubmit={onSubmit}
        showCommentAction={false}
        showAgentAction
        agentLabel="Edit with AI"
      />,
    );
    const buttons = Array.from(container.querySelectorAll("button"));
    expect(container.querySelector('button[type="submit"]')).toBeNull();
    const editWithAi = buttons.find(
      (button) => button.textContent?.trim() === "Edit with AI",
    );
    expect(editWithAi).toBeTruthy();
    act(() => editWithAi?.click());
    expect(onSubmit).toHaveBeenCalledWith("agent");
  });

  it("hides the agent action unless a consumer asks for it", async () => {
    await render(
      <ReviewCommentComposer
        value="Looks good"
        onChange={() => {}}
        onSubmit={() => {}}
      />,
    );
    expect(container.textContent).not.toContain("Send to agent");

    await render(
      <ReviewCommentComposer
        value="Looks good"
        onChange={() => {}}
        onSubmit={() => {}}
        agentAction={<button type="button">Ask the agent</button>}
      />,
    );
    expect(container.textContent).toContain("Ask the agent");
    expect(container.textContent).not.toContain("Send to agent");

    await render(
      <ReviewCommentComposer
        value="Looks good"
        onChange={() => {}}
        onSubmit={() => {}}
        showAgentAction={false}
        agentAction={<button type="button">Ask the agent</button>}
      />,
    );
    expect(container.textContent).not.toContain("Ask the agent");
  });

  it("routes implicit submission to the visible agent action", async () => {
    const onSubmit = vi.fn();
    await render(
      <ReviewCommentComposer
        value="Make the heading concise"
        onChange={() => {}}
        onSubmit={onSubmit}
        showCommentAction={false}
        showAgentAction
      />,
    );
    const event = keydown("Enter");
    expect(event.defaultPrevented).toBe(true);
    act(() => {
      container
        .querySelector("form")
        ?.dispatchEvent(
          new Event("submit", { bubbles: true, cancelable: true }),
        );
    });
    expect(onSubmit).toHaveBeenCalledTimes(2);
    expect(onSubmit).toHaveBeenNthCalledWith(1, "agent");
    expect(onSubmit).toHaveBeenNthCalledWith(2, "agent");
  });

  it("puts attachments above the toolbar and tools-end inside the tools", async () => {
    await render(
      <ReviewCommentComposer
        value="A useful reply"
        onChange={() => {}}
        onSubmit={() => {}}
        showCommentTools
        mentionOptions={[alice]}
        commentToolsEnd={<span data-review-tools-end />}
        attachments={<span data-review-attachments-slot />}
      />,
    );
    const tools = container.querySelector<HTMLElement>(
      "[data-review-comment-tools]",
    );
    const trailingTools = container.querySelector<HTMLElement>(
      "[data-review-comment-tools-end]",
    );
    expect(trailingTools?.parentElement).toBe(tools);
    expect(
      trailingTools?.previousElementSibling?.getAttribute("aria-label"),
    ).toBe("Mention someone");
    expect(tools?.querySelector('[aria-label="Add emoji"]')).not.toBeNull();
    expect(
      container.querySelector('button[type="submit"]')?.parentElement,
    ).not.toBe(tools);
    const attachments = container.querySelector(
      "[data-review-attachments-slot]",
    );
    expect(
      attachments!.compareDocumentPosition(tools!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("restores a backward selection across a mention when a draft reopens", async () => {
    const composer = createRef<ReviewCommentComposerHandle>();
    const changed = vi.fn();
    const draft = (
      <Harness
        initialValue="Hi @Alice, look"
        initialMentions={[alice]}
        composerRef={composer}
        onSelectionChange={changed}
      />
    );
    await render(draft);
    const { state, view } = editorDom().editor;
    expect(state.doc.firstChild?.childCount).toBe(3);
    act(() => {
      view.dispatch(
        state.tr.setSelection(TextSelection.create(state.doc, 7, 3)),
      );
    });
    const saved = composer.current?.getSelection();
    expect(saved).toEqual({ start: 3, end: 7, direction: "backward" });
    expect(changed).toHaveBeenLastCalledWith(saved);
    if (!saved) throw new Error("Missing selection");
    await render(null);
    await render(draft);
    await act(async () => {
      composer.current?.setSelection(saved);
    });
    expect(document.activeElement).toBe(editorDom());
    expect(editorDom().editor.state.selection.anchor).toBe(7);
    expect(editorDom().editor.state.selection.head).toBe(3);
  });

  it("restores a caret inside a shortened draft without changing its text", async () => {
    const composer = createRef<ReviewCommentComposerHandle>();
    const onChange = vi.fn();
    await render(
      <Harness initialValue="Hi" composerRef={composer} onChange={onChange} />,
    );
    await act(async () => {
      composer.current?.setSelection({ start: 20, end: 20, direction: "none" });
    });
    expect(composer.current?.getSelection()).toEqual({
      start: 3,
      end: 3,
      direction: "none",
    });
    expect(onChange).not.toHaveBeenCalled();
  });

  it("does not focus a disabled reply or restore an invalid cursor position", async () => {
    const composer = createRef<ReviewCommentComposerHandle>();
    await render(<Harness composerRef={composer} disabled />);
    expect(
      composer.current?.setSelection({ start: 1, end: 1, direction: "none" }),
    ).toBe(false);
    await render(<Harness composerRef={composer} />);
    expect(
      composer.current?.setSelection({
        start: NaN,
        end: 2,
        direction: "forward",
      }),
    ).toBe(false);
    expect(document.activeElement).not.toBe(editorDom());
  });

  describe("images", () => {
    function imageFile(name: string, type = "image/png") {
      return new File(["x"], name, { type });
    }

    const uploaded = (file: File): ReviewCommentImage => ({
      url: `https://cdn.builder.io/api/v1/image/${file.name}`,
      name: file.name,
      contentType: file.type,
    });

    function ImageHarness(
      props: Partial<ComponentProps<typeof ReviewCommentComposer>> & {
        initialImages?: ReviewCommentImage[];
        initialValue?: string;
        onImages?: (images: ReviewCommentImage[]) => void;
      },
    ) {
      const {
        initialImages = [],
        initialValue = "",
        onImages,
        ...rest
      } = props;
      const [value, setValue] = useState(initialValue);
      const [images, setImages] = useState(initialImages);
      return (
        <ReviewCommentComposer
          value={value}
          onChange={setValue}
          images={images}
          onImagesChange={(next) => {
            setImages(next);
            onImages?.(next);
          }}
          onSubmit={() => {}}
          {...rest}
        />
      );
    }

    function paste(files: File[], text = "") {
      const event = new Event("paste", { bubbles: true, cancelable: true });
      Object.defineProperty(event, "clipboardData", {
        value: {
          files,
          types: [...(text ? ["text/plain"] : []), "Files"],
          getData: (type: string) => (type === "text/plain" ? text : ""),
        },
      });
      act(() => {
        editorDom().dispatchEvent(event);
      });
      return event;
    }

    function drop(target: Element, files: File[]) {
      const event = new Event("drop", { bubbles: true, cancelable: true });
      Object.defineProperty(event, "dataTransfer", {
        value: { files, types: ["Files"] },
      });
      act(() => {
        target.dispatchEvent(event);
      });
      return event;
    }

    function pick(files: File[]) {
      const input = container.querySelector<HTMLInputElement>(
        "[data-review-image-input]",
      )!;
      Object.defineProperty(input, "files", {
        value: files,
        configurable: true,
      });
      act(() => {
        input.dispatchEvent(new Event("change", { bubbles: true }));
      });
    }

    function shownImages() {
      return Array.from(
        container.querySelectorAll<HTMLImageElement>(
          "[data-review-composer-image] img",
        ),
      ).map((img) => img.alt);
    }

    function sendButton() {
      return container.querySelector<HTMLButtonElement>(
        'button[type="submit"]',
      )!;
    }

    it("takes a pasted image and sends it with no text", async () => {
      const uploadImage = vi.fn(async (file: File) => uploaded(file));
      const onSubmit = vi.fn();
      await render(
        <ImageHarness uploadImage={uploadImage} onSubmit={onSubmit} />,
      );
      expect(sendButton().disabled).toBe(true);

      const event = paste([imageFile("shot.png")]);
      expect(event.defaultPrevented).toBe(true);
      await act(async () => {});
      expect(uploadImage).toHaveBeenCalledTimes(1);
      expect(shownImages()).toEqual(["shot.png"]);
      expect(editorDom().textContent).toBe("");

      expect(sendButton().disabled).toBe(false);
      act(() => sendButton().click());
      expect(onSubmit).toHaveBeenCalledWith("human");
    });

    it("pastes a spreadsheet's cells as text, not as the picture of them", async () => {
      const uploadImage = vi.fn(async (file: File) => uploaded(file));
      await render(<ImageHarness uploadImage={uploadImage} />);
      const event = paste([imageFile("cells.png")], "a\tb");
      await act(async () => {});
      expect(event.defaultPrevented).toBe(true);
      expect(uploadImage).not.toHaveBeenCalled();
      expect(editorDom().textContent).toContain("a");
    });

    it("takes dropped and picked images, up to five, and ignores other files", async () => {
      const uploadImage = vi.fn(async (file: File) => uploaded(file));
      await render(<ImageHarness uploadImage={uploadImage} />);
      const toolbar = container.querySelector("[data-review-comment-tools]")!;
      const dropped = drop(toolbar, [
        imageFile("one.png"),
        new File(["x"], "notes.pdf", { type: "application/pdf" }),
        imageFile("two.jpg", "image/jpeg"),
      ]);
      expect(dropped.defaultPrevented).toBe(true);
      await act(async () => {});
      pick([
        imageFile("three.png"),
        imageFile("four.png"),
        imageFile("five.png"),
        imageFile("six.png"),
      ]);
      await act(async () => {});
      expect(shownImages()).toEqual([
        "one.png",
        "two.jpg",
        "three.png",
        "four.png",
        "five.png",
      ]);
      expect(uploadImage).toHaveBeenCalledTimes(5);
      expect(
        container.querySelector<HTMLButtonElement>(
          "[data-review-image-button]",
        )!.disabled,
      ).toBe(true);

      // A sixth pasted image is still the box's, so it doesn't paste as text.
      expect(paste([imageFile("seven.png")]).defaultPrevented).toBe(true);
      expect(uploadImage).toHaveBeenCalledTimes(5);
    });

    it("keeps a file dragged over the box from the drop zone under it", async () => {
      const uploadImage = vi.fn(async (file: File) => uploaded(file));
      const pageDrop = vi.fn();
      const pageDrag = vi.fn();
      await render(
        <div
          onDragEnter={pageDrag}
          onDragOver={pageDrag}
          onDragLeave={pageDrag}
          onDrop={pageDrop}
        >
          <ImageHarness uploadImage={uploadImage} />
        </div>,
      );
      const toolbar = container.querySelector("[data-review-comment-tools]")!;
      for (const type of ["dragenter", "dragover", "dragleave"]) {
        const event = new Event(type, { bubbles: true, cancelable: true });
        Object.defineProperty(event, "dataTransfer", {
          value: { files: [], types: ["Files"] },
        });
        act(() => {
          toolbar.dispatchEvent(event);
        });
      }
      expect(drop(toolbar, [imageFile("one.png")]).defaultPrevented).toBe(true);
      // Another kind of file isn't opened by the page either.
      const pdf = new File(["x"], "notes.pdf", { type: "application/pdf" });
      expect(drop(toolbar, [pdf]).defaultPrevented).toBe(true);
      await act(async () => {});
      expect(shownImages()).toEqual(["one.png"]);
      expect(pageDrag).not.toHaveBeenCalled();
      expect(pageDrop).not.toHaveBeenCalled();
    });

    it("doesn't send while an image is uploading", async () => {
      let finish: (image: ReviewCommentImage) => void = () => {};
      const uploadImage = vi.fn(
        () =>
          new Promise<ReviewCommentImage>((resolve) => {
            finish = resolve;
          }),
      );
      await render(
        <ImageHarness initialValue="See this" uploadImage={uploadImage} />,
      );
      expect(sendButton().disabled).toBe(false);
      paste([imageFile("slow.png")]);
      expect(sendButton().disabled).toBe(true);
      await act(async () => finish(uploaded(imageFile("slow.png"))));
      expect(shownImages()).toEqual(["slow.png"]);
      expect(sendButton().disabled).toBe(false);
    });

    it("keeps both batches when they finish before the box renders again", async () => {
      const finishers = new Map<string, () => void>();
      const uploadImage = vi.fn(
        (file: File) =>
          new Promise<ReviewCommentImage>((resolve) => {
            finishers.set(file.name, () => resolve(uploaded(file)));
          }),
      );
      await render(<ImageHarness uploadImage={uploadImage} />);
      pick([imageFile("first.png")]);
      paste([imageFile("second.png")]);
      await act(async () => {
        finishers.get("first.png")?.();
        finishers.get("second.png")?.();
        // Both batches land before React renders the first one's images.
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(shownImages()).toEqual(["first.png", "second.png"]);
    });

    it("leaves out an image still uploading when the box moves to another draft", async () => {
      let finish: (image: ReviewCommentImage) => void = () => {};
      const uploadImage = vi.fn(
        () =>
          new Promise<ReviewCommentImage>((resolve) => {
            finish = resolve;
          }),
      );
      const onImages = vi.fn();
      const box = (imageTarget: string) => (
        <ImageHarness
          initialValue="See this"
          uploadImage={uploadImage}
          onImages={onImages}
          imageTarget={imageTarget}
        />
      );
      await render(box("reply:t1"));
      paste([imageFile("slow.png")]);
      expect(sendButton().disabled).toBe(true);

      await render(box("reply:t2"));
      expect(sendButton().disabled).toBe(false);
      await act(async () => finish(uploaded(imageFile("slow.png"))));
      expect(onImages).not.toHaveBeenCalled();
      expect(shownImages()).toEqual([]);
    });

    it("still counts an upload as running when an earlier one for its draft finishes", async () => {
      const finishers = new Map<string, () => void>();
      const uploadImage = vi.fn(
        (file: File) =>
          new Promise<ReviewCommentImage>((resolve) => {
            finishers.set(file.name, () => resolve(uploaded(file)));
          }),
      );
      const box = (imageTarget: string) => (
        <ImageHarness
          initialValue="See this"
          uploadImage={uploadImage}
          imageTarget={imageTarget}
        />
      );
      await render(box("reply:t1"));
      paste([imageFile("first.png")]);
      await render(box("reply:t2"));
      paste([imageFile("other.png")]);
      await render(box("reply:t1"));
      paste([imageFile("second.png")]);

      await act(async () => finishers.get("first.png")?.());
      expect(sendButton().disabled).toBe(true);
      expect(shownImages()).toEqual([]);
      await act(async () => finishers.get("second.png")?.());
      expect(sendButton().disabled).toBe(false);
      expect(shownImages()).toEqual(["second.png"]);
    });

    it("takes no more images than maxImages leaves room for", async () => {
      const uploadImage = vi.fn(async (file: File) => uploaded(file));
      await render(<ImageHarness uploadImage={uploadImage} maxImages={2} />);
      pick([
        imageFile("one.png"),
        imageFile("two.png"),
        imageFile("three.png"),
      ]);
      await act(async () => {});
      expect(shownImages()).toEqual(["one.png", "two.png"]);
      expect(uploadImage).toHaveBeenCalledTimes(2);
      expect(
        container.querySelector<HTMLButtonElement>(
          "[data-review-image-button]",
        )!.disabled,
      ).toBe(true);
    });

    it("removes an image, and adds the ones that uploaded when one fails", async () => {
      const failure = new Error("storage is full");
      const uploadImage = vi.fn(async (file: File) => {
        if (file.name === "bad.png") throw failure;
        return uploaded(file);
      });
      const onImageUploadError = vi.fn();
      const onImages = vi.fn();
      await render(
        <ImageHarness
          uploadImage={uploadImage}
          onImageUploadError={onImageUploadError}
          onImages={onImages}
          initialImages={[uploaded(imageFile("kept.png"))]}
        />,
      );
      pick([imageFile("bad.png"), imageFile("good.png")]);
      await act(async () => {});
      expect(onImageUploadError).toHaveBeenCalledWith(failure);
      expect(shownImages()).toEqual(["kept.png", "good.png"]);

      const remove = container.querySelector<HTMLButtonElement>(
        '[aria-label="Remove image: kept.png"]',
      )!;
      act(() => remove.click());
      expect(shownImages()).toEqual(["good.png"]);
      expect(onImages).toHaveBeenLastCalledWith([
        uploaded(imageFile("good.png")),
      ]);
    });

    it("keeps keyboard focus in the draft as images are removed", async () => {
      await render(
        <ImageHarness
          initialImages={["one", "two", "three"].map((name) =>
            uploaded(imageFile(name)),
          )}
        />,
      );
      function removeButton(name: string) {
        const button = container.querySelector<HTMLButtonElement>(
          `[aria-label="Remove image: ${name}"]`,
        );
        if (!button) throw new Error(`No remove button for ${name}`);
        return button;
      }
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
      await vi.waitFor(() => expect(document.activeElement).toBe(editorDom()));
    });

    it("names one image control, which opens a file input kept out of the tab order", async () => {
      await render(<ImageHarness attachImageLabel="Bild anhängen" />);
      const input = container.querySelector<HTMLInputElement>(
        "[data-review-image-input]",
      )!;
      expect(input.type).toBe("file");
      // `hidden` (display: none) leaves the accessibility tree, where an
      // unnamed file input fails axe's `label` rule.
      expect(input.classList.contains("hidden")).toBe(true);
      expect(input.tabIndex).toBe(-1);
      const named = container.querySelectorAll('[aria-label="Bild anhängen"]');
      expect(named).toHaveLength(1);
      const button = container.querySelector<HTMLButtonElement>(
        "[data-review-image-button]",
      )!;
      expect(named[0]).toBe(button);
      const pickFiles = vi.spyOn(input, "click");
      act(() => button.click());
      expect(pickFiles).toHaveBeenCalledTimes(1);
    });

    it("offers no image control, paste or drop unless the host takes images", async () => {
      await render(<Harness />);
      expect(container.querySelector("[data-review-image-button]")).toBeNull();
      expect(paste([imageFile("shot.png")]).defaultPrevented).toBe(false);
    });
  });

  it("inserts an emoji into the text", async () => {
    let state: { value: string } = { value: "" };
    await render(
      <Harness showCommentTools onState={(next) => (state = next)} />,
    );
    const emojiButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Add emoji"]',
    );
    await act(async () => {
      emojiButton!.dispatchEvent(
        new MouseEvent("pointerdown", { button: 0, bubbles: true }),
      );
      emojiButton!.click();
    });
    const party = Array.from(
      document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ).find((item) => item.textContent?.includes("🎉"));
    expect(party).toBeTruthy();
    await act(async () => party?.click());
    expect(state.value).toBe("🎉");
  });

  it("marks the portaled emoji menu as review UI", async () => {
    await render(<Harness showCommentTools />);
    const emojiButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Add emoji"]',
    );
    await act(async () => {
      emojiButton!.dispatchEvent(
        new MouseEvent("pointerdown", { button: 0, bubbles: true }),
      );
      emojiButton!.click();
    });
    const menu = document.querySelector<HTMLElement>('[role="menu"]');
    expect(menu?.hasAttribute("data-review-popover")).toBe(true);
    expect(container.contains(menu)).toBe(false);
  });

  it("marks the portaled mention picker as review UI", async () => {
    await render(<Harness />);
    keydown("@");
    await act(async () => {});
    const listbox = mentionListbox();
    expect(listbox?.hasAttribute("data-review-popover")).toBe(true);
    expect(container.contains(listbox)).toBe(false);
  });

  it("submits the same plain string a textarea would, without a mention", async () => {
    const onSubmit = vi.fn();
    let state = { value: "", mentions: [] as ReviewMention[] };
    await render(
      <Harness onSubmit={onSubmit} onState={(next) => (state = next)} />,
    );
    typeText("Hello");
    const shiftEnter = keydown("Enter", { shiftKey: true });
    expect(shiftEnter.defaultPrevented).toBe(true);
    expect(onSubmit).not.toHaveBeenCalled();
    typeText("world");
    expect(state.value).toBe("Hello\nworld");

    keydown("Enter");
    expect(onSubmit).toHaveBeenCalledWith("human");
    expect(state).toEqual({ value: "Hello\nworld", mentions: [] });
  });

  it("sends on Enter and Cmd/Ctrl+Enter, but not while an input method is composing", async () => {
    const onSubmit = vi.fn();
    await render(<Harness initialValue="Hello" onSubmit={onSubmit} />);

    keydown("Enter", { isComposing: true });
    const legacyComposing = new KeyboardEvent("keydown", {
      key: "Enter",
      bubbles: true,
      cancelable: true,
    });
    Object.defineProperty(legacyComposing, "keyCode", { value: 229 });
    act(() => {
      editorDom().dispatchEvent(legacyComposing);
    });
    expect(onSubmit).not.toHaveBeenCalled();

    keydown("Enter", { metaKey: true });
    keydown("Enter", { ctrlKey: true });
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });

  it("leaves Enter for new lines when submitOnEnter is off, and still sends on Cmd/Ctrl+Enter", async () => {
    const onSubmit = vi.fn();
    await render(
      <Harness
        initialValue="Hello"
        submitOnEnter={false}
        onSubmit={onSubmit}
      />,
    );
    keydown("Enter");
    expect(onSubmit).not.toHaveBeenCalled();

    keydown("Enter", { ctrlKey: true });
    expect(onSubmit).toHaveBeenCalledWith("human");
  });

  describe("formatting", () => {
    function formatToolbar() {
      return document.querySelector<HTMLElement>(
        "[data-review-format-toolbar]",
      );
    }

    function toolbarButton(label: string) {
      const button = formatToolbar()?.querySelector<HTMLButtonElement>(
        `button[aria-label="${label}"]`,
      );
      if (!button) throw new Error(`no toolbar button ${label}`);
      return button;
    }

    function linkField() {
      return document.querySelector<HTMLInputElement>(
        'input[aria-label="Link address"]',
      );
    }

    function typeInto(input: HTMLInputElement, text: string) {
      act(() => {
        Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          "value",
        )?.set?.call(input, text);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
    }

    function paste(text: string) {
      const clipboardData = new DataTransfer();
      clipboardData.setData("text/plain", text);
      act(() => {
        editorDom().dispatchEvent(
          new ClipboardEvent("paste", {
            clipboardData,
            bubbles: true,
            cancelable: true,
          }),
        );
      });
    }

    it("formats the selection with the keyboard and saves Markdown", async () => {
      let state = { value: "", mentions: [] as ReviewMention[] };
      await render(<Harness onState={(next) => (state = next)} />);
      typeText("Hello world");
      placeCaret(7, 12);
      keydown("b", { ctrlKey: true });
      expect(state.value).toBe("Hello **world**");
      keydown("i", { ctrlKey: true });
      expect(state.value).toBe("Hello ***world***");
    });

    it("shows a bar over selected text that formats it", async () => {
      let state = { value: "", mentions: [] as ReviewMention[] };
      await render(<Harness onState={(next) => (state = next)} />);
      focusEditor();
      typeText("Hello world");
      expect(formatToolbar()).toBeNull();

      placeCaret(7, 12);
      const toolbar = formatToolbar();
      expect(toolbar?.getAttribute("role")).toBe("toolbar");
      expect(toolbar?.hasAttribute("data-review-popover")).toBe(true);
      act(() => toolbarButton("Strikethrough").click());
      expect(state.value).toBe("Hello ~~world~~");
      expect(toolbarButton("Strikethrough").getAttribute("aria-pressed")).toBe(
        "true",
      );
      expect(document.activeElement).toBe(editorDom());

      placeCaret(3);
      expect(formatToolbar()).toBeNull();
    });

    it("links the selection from Cmd/Ctrl+K without sending", async () => {
      const onSubmit = vi.fn();
      let state = { value: "", mentions: [] as ReviewMention[] };
      await render(
        <Harness onSubmit={onSubmit} onState={(next) => (state = next)} />,
      );
      focusEditor();
      typeText("see docs");
      placeCaret(5, 9);
      const shortcut = keydown("k", { ctrlKey: true });
      expect(shortcut.defaultPrevented).toBe(true);
      const field = linkField();
      if (!field) throw new Error("link field not open");
      typeInto(field, "example.com/docs");
      act(() => {
        field.form?.dispatchEvent(
          new Event("submit", { bubbles: true, cancelable: true }),
        );
      });
      expect(state.value).toBe("see [docs](https://example.com/docs)");
      expect(onSubmit).not.toHaveBeenCalled();
      expect(linkField()).toBeNull();
    });

    // Selected text, and just the caret, where the link is typed in.
    for (const [where, from, to, linked] of [
      ["over selected text", 5, 9, "see [docs](https://example.com)"],
      ["at the caret", 9, 9, "see docs[example.com](https://example.com)"],
    ] as const) {
      it(`keeps the link field open on an address a comment wouldn't link, ${where}`, async () => {
        let state = { value: "", mentions: [] as ReviewMention[] };
        await render(<Harness onState={(next) => (state = next)} />);
        focusEditor();
        typeText("see docs");
        const submitLink = (field: HTMLInputElement) =>
          act(() => {
            field.form?.dispatchEvent(
              new Event("submit", { bubbles: true, cancelable: true }),
            );
          });
        placeCaret(from, to);
        keydown("k", { ctrlKey: true });
        const field = linkField();
        if (!field) throw new Error("link field not open");
        typeInto(field, "javascript:alert(1)");
        submitLink(field);
        expect(state.value).toBe("see docs");
        expect(linkField()?.getAttribute("aria-invalid")).toBe("true");
        typeInto(field, "example.com");
        expect(linkField()?.hasAttribute("aria-invalid")).toBe(false);
        submitLink(field);
        expect(state.value).toBe(linked);
        expect(linkField()).toBeNull();
      });
    }

    it("links the text the page shows selected, before the editor hears of it", async () => {
      let state = { value: "", mentions: [] as ReviewMention[] };
      await render(
        <Harness
          initialValue="Make the button blue"
          onState={(next) => (state = next)}
        />,
      );
      focusEditor();
      placeCaret(10);
      // Shift+Arrow, then Cmd/Ctrl+K at once: the browser hasn't yet told the
      // editor the selection moved.
      const late = (event: Event) => event.stopImmediatePropagation();
      document.addEventListener("selectionchange", late, true);
      try {
        const text = editorDom().querySelector("p")?.firstChild;
        if (!text) throw new Error("no text in the box");
        document.getSelection()?.setBaseAndExtent(text, 9, text, 15);
        keydown("k", { ctrlKey: true });
      } finally {
        document.removeEventListener("selectionchange", late, true);
      }
      const field = linkField();
      if (!field) throw new Error("link field not open");
      typeInto(field, "example.com/docs");
      act(() => {
        field.form?.dispatchEvent(
          new Event("submit", { bubbles: true, cancelable: true }),
        );
      });
      expect(state.value).toBe(
        "Make the [button](https://example.com/docs) blue",
      );
    });

    it("goes on with a list on Enter, and sends once the list has ended", async () => {
      const onSubmit = vi.fn();
      let state = { value: "", mentions: [] as ReviewMention[] };
      await render(
        <Harness onSubmit={onSubmit} onState={(next) => (state = next)} />,
      );
      act(() => {
        editorDom().editor.commands.toggleBulletList();
      });
      typeText("one");
      keydown("Enter");
      typeText("two");
      keydown("Enter", { shiftKey: true });
      typeText("three");
      expect(state.value).toBe("- one\n- two\n- three");
      expect(onSubmit).not.toHaveBeenCalled();

      keydown("Enter");
      keydown("Enter");
      expect(onSubmit).not.toHaveBeenCalled();
      expect(editorDom().editor.isActive("bulletList")).toBe(false);
      keydown("Enter");
      expect(onSubmit).toHaveBeenCalledWith("human");
      expect(state.value).toBe("- one\n- two\n- three");
    });

    it("keeps Enter inside a code block, where @ is only a character", async () => {
      const onSubmit = vi.fn();
      let state = { value: "", mentions: [] as ReviewMention[] };
      await render(
        <Harness onSubmit={onSubmit} onState={(next) => (state = next)} />,
      );
      act(() => {
        editorDom().editor.commands.toggleCodeBlock();
      });
      typeText("a");
      keydown("Enter");
      const at = keydown("@");
      expect(at.defaultPrevented).toBe(false);
      expect(mentionListbox()).toBeNull();
      typeText("b");
      expect(state.value).toBe("```\na\nb\n```");
      expect(onSubmit).not.toHaveBeenCalled();

      keydown("Enter", { ctrlKey: true });
      expect(onSubmit).toHaveBeenCalledWith("human");
    });

    it("leaves a code block on a third Shift+Enter, as on a third Enter", async () => {
      await render(<Harness initialValue={"```\na\n```"} />);
      focusEditor();
      placeCaret(editorDom().editor.state.doc.content.size - 1);
      keydown("Enter", { shiftKey: true });
      keydown("Enter", { shiftKey: true });
      expect(editorDom().editor.isActive("codeBlock")).toBe(true);
      keydown("Enter", { shiftKey: true });
      expect(editorDom().editor.isActive("codeBlock")).toBe(false);
    });

    it("links code and keeps it code, as a comment can", async () => {
      let state = { value: "", mentions: [] as ReviewMention[] };
      await render(
        <Harness initialValue={"`hello`"} onState={(next) => (state = next)} />,
      );
      focusEditor();
      placeCaret(1, 6);
      keydown("k", { ctrlKey: true });
      const field = linkField();
      if (!field) throw new Error("link field not open");
      typeInto(field, "example.com");
      act(() => {
        field.form?.dispatchEvent(
          new Event("submit", { bubbles: true, cancelable: true }),
        );
      });
      expect(state.value).toBe("[`hello`](https://example.com)");
    });

    it("closes the link field once the box is disabled", async () => {
      const onChange = vi.fn();
      const props = { value: "hello", onChange, onSubmit: () => {} };
      await render(<ReviewCommentComposer {...props} />);
      focusEditor();
      placeCaret(1, 6);
      keydown("k", { ctrlKey: true });
      expect(linkField()).not.toBeNull();
      await render(<ReviewCommentComposer {...props} disabled />);
      expect(linkField()).toBeNull();
      expect(onChange).not.toHaveBeenCalled();
    });

    it("sends on Cmd/Ctrl+Enter with the mention picker open, and Shift+Enter picks no one", async () => {
      const onSubmit = vi.fn();
      let state = { value: "", mentions: [] as ReviewMention[] };
      await render(
        <Harness onSubmit={onSubmit} onState={(next) => (state = next)} />,
      );
      focusEditor();
      keydown("@");
      await act(async () => {});
      expect(mentionListbox()).not.toBeNull();
      keydown("Enter", { shiftKey: true });
      expect(state.mentions).toEqual([]);
      expect(onSubmit).not.toHaveBeenCalled();

      keydown("@");
      await act(async () => {});
      expect(mentionListbox()).not.toBeNull();
      keydown("Enter", { ctrlKey: true });
      expect(onSubmit).toHaveBeenCalledWith("human");
      expect(state.mentions).toEqual([]);
    });

    it("reads pasted text as Markdown, and Shift-pasted text as typed", async () => {
      let state = { value: "", mentions: [] as ReviewMention[] };
      await render(<Harness onState={(next) => (state = next)} />);
      paste("**bold** and [a link](https://example.com)\n- item");
      expect(state.value).toBe(
        "**bold** and [a link](https://example.com)\n\n- item",
      );

      act(() => {
        editorDom().editor.commands.clearContent(true);
      });
      act(() => {
        editorDom().editor.view.pasteText("**not bold**");
      });
      expect(state.value).toBe("\\*\\*not bold\\*\\*");
    });

    it("keeps the caret where it is when the host renders its own value again", async () => {
      const body = "  spaced  out  ";
      const props = { value: body, onChange: () => {}, onSubmit: () => {} };
      await render(<ReviewCommentComposer {...props} mentions={[]} />);
      placeCaret(3);
      await render(<ReviewCommentComposer {...props} mentions={[]} />);
      expect(editorDom().editor.state.selection.from).toBe(3);
    });
  });

  it("opens the picker above the field on @ and picks with the keyboard", async () => {
    const onSubmit = vi.fn();
    let state = { value: "", mentions: [] as ReviewMention[] };
    await render(
      <Harness onSubmit={onSubmit} onState={(next) => (state = next)} />,
    );
    typeText("Hey ");
    const atKey = keydown("@");
    expect(atKey.defaultPrevented).toBe(true);
    await act(async () => {});
    expect(state.value).toBe("Hey @");
    const options = mentionOptionLabels();
    expect(options).toHaveLength(2);
    expect(options[0]).toContain("alice@example.com");
    expect(options[1]).toContain("bob@example.com");
    expect(mentionListbox()?.getAttribute("data-side")).toBe("top");

    keydown("ArrowDown");
    expect(
      document.querySelector("[data-review-mention-option][data-active]")
        ?.textContent,
    ).toContain("Bob");
    keydown("Enter");
    await act(async () => {});

    expect(onSubmit).not.toHaveBeenCalled();
    expect(state.value).toBe("Hey @Bob");
    expect(state.mentions).toEqual([bob]);
    expect(
      container.querySelector("[data-review-mention-chip]")?.textContent,
    ).toBe("@Bob");
    expect(mentionListbox()).toBeNull();

    typeText(" thanks");
    keydown("Enter");
    expect(onSubmit).toHaveBeenCalledWith("human");
    expect(state.value).toBe("Hey @Bob thanks");
    expect(state.mentions).toEqual([bob]);
  });

  it("reports what follows the @ to the host, and an empty query once the picker closes", async () => {
    const onMentionQueryChange = vi.fn();
    await render(<Harness onMentionQueryChange={onMentionQueryChange} />);
    keydown("@");
    expect(onMentionQueryChange).not.toHaveBeenCalled();
    typeText("al");
    await act(async () => {});
    expect(onMentionQueryChange).toHaveBeenLastCalledWith("al");
    keydown("Escape");
    expect(onMentionQueryChange).toHaveBeenLastCalledWith("");
  });

  it("keeps the picker open, saying no one matched, when the host answers a query with no one", async () => {
    function SearchedHarness() {
      const [query, setQuery] = useState("");
      return (
        <Harness
          mentionOptions={query === "zzz" ? [] : [alice, bob]}
          onMentionQueryChange={setQuery}
        />
      );
    }
    await render(<SearchedHarness />);
    keydown("@");
    typeText("zzz");
    await act(async () => {});
    expect(mentionOptionLabels()).toEqual([]);
    expect(mentionListbox()).toBeNull();
    expect(document.body.textContent).toContain("No people found");
  });

  it("tells the host to drop its query when the composer goes away mid-search", async () => {
    const onMentionQueryChange = vi.fn();
    await render(<Harness onMentionQueryChange={onMentionQueryChange} />);
    keydown("@");
    typeText("al");
    await act(async () => {});
    onMentionQueryChange.mockClear();

    act(() => root.unmount());
    expect(onMentionQueryChange).toHaveBeenCalledTimes(1);
    expect(onMentionQueryChange).toHaveBeenCalledWith("");
    // The afterEach unmount must find a mounted root again.
    root = createRoot(container);
  });

  it("does not call the host on unmount when no search was open", async () => {
    const onMentionQueryChange = vi.fn();
    await render(<Harness onMentionQueryChange={onMentionQueryChange} />);
    keydown("@");
    await act(async () => {});
    onMentionQueryChange.mockClear();

    act(() => root.unmount());
    expect(onMentionQueryChange).not.toHaveBeenCalled();
    root = createRoot(container);
  });

  it("says nothing about no one matching while the host is still searching", async () => {
    function SearchingHarness({ loading }: { loading: boolean }) {
      return (
        <Harness
          mentionOptions={[alice, bob]}
          mentionOptionsLoading={loading}
          onMentionQueryChange={() => {}}
        />
      );
    }
    await render(<SearchingHarness loading />);
    keydown("@");
    typeText("zzz");
    await act(async () => {});
    expect(mentionListbox()).toBeNull();
    expect(document.body.textContent).not.toContain("No people found");

    await render(<SearchingHarness loading={false} />);
    expect(document.body.textContent).toContain("No people found");
  });

  it("says the search failed, not that no one matched, when the host could not answer", async () => {
    await render(
      <Harness
        mentionOptions={[alice, bob]}
        mentionOptionsFailed
        mentionFailedLabel="Could not load people"
        onMentionQueryChange={() => {}}
      />,
    );
    keydown("@");
    typeText("zzz");
    await act(async () => {});
    expect(document.body.textContent).toContain("Could not load people");
    expect(document.body.textContent).not.toContain("No people found");
    expect(liveRegion().textContent).toBe("Could not load people");
  });

  it("still offers the matches it already has when a search failed", async () => {
    await render(
      <Harness
        mentionOptions={[alice, bob]}
        mentionOptionsFailed
        onMentionQueryChange={() => {}}
      />,
    );
    keydown("@");
    typeText("ali");
    await act(async () => {});
    expect(mentionOptionLabels()).toHaveLength(1);
    expect(mentionOptionLabels()[0]).toContain("Alice");
  });

  it("shows matches the host's stale list already has while it searches", async () => {
    await render(
      <Harness
        mentionOptions={[alice, bob]}
        mentionOptionsLoading
        onMentionQueryChange={() => {}}
      />,
    );
    keydown("@");
    typeText("ali");
    await act(async () => {});
    expect(mentionOptionLabels()).toHaveLength(1);
    expect(mentionOptionLabels()[0]).toContain("Alice");
  });

  it("does not open a picker for a bare @ when there is no one to offer", async () => {
    await render(
      <Harness mentionOptions={[]} onMentionQueryChange={vi.fn()} />,
    );
    keydown("@");
    await act(async () => {});
    expect(document.body.textContent).not.toContain("No people found");
  });

  it("filters the picker by what follows the @", async () => {
    await render(<Harness />);
    keydown("@");
    typeText("ali");
    await act(async () => {});
    expect(mentionOptionLabels()).toHaveLength(1);
    expect(mentionOptionLabels()[0]).toContain("Alice");
    typeText("zzz");
    await act(async () => {});
    expect(document.body.textContent).toContain("No people found");
  });

  it("moves the highlight across the Agents heading and inserts the agent", async () => {
    let state: { value: string; mentions: ReviewMention[] } = {
      value: "",
      mentions: [],
    };
    await render(
      <Harness
        mentionOptions={[alice, bob, claude]}
        onState={(next) => (state = next)}
      />,
    );
    keydown("@");
    await act(async () => {});
    expect(mentionListbox()?.textContent).toContain("Agents");
    keydown("ArrowDown");
    keydown("ArrowDown");
    expect(
      document.querySelector("[data-review-mention-option][data-active]")
        ?.textContent,
    ).toContain("Claude Sonnet 5.5");
    keydown("Enter");
    await act(async () => {});

    expect(state.value).toBe("@Claude Sonnet 5.5");
    // The description is picker-only; the stored mention keeps label/email/id.
    expect(state.mentions).toEqual([
      { label: "Claude Sonnet 5.5", email: null, id: claude.id },
    ]);
  });

  it("filters the picker by an agent's description", async () => {
    await render(<Harness mentionOptions={[alice, claude]} />);
    keydown("@");
    typeText("anthro");
    await act(async () => {});
    expect(mentionOptionLabels()).toHaveLength(1);
    expect(mentionOptionLabels()[0]).toContain("Claude Sonnet 5.5");
  });

  it("renders the agents heading with the label it is given", async () => {
    await render(
      <Harness mentionOptions={[alice, claude]} agentsLabel="Agenten" />,
    );
    keydown("@");
    await act(async () => {});
    expect(mentionListbox()?.textContent).toContain("Agenten");
  });

  it("closes the picker on Escape before it cancels the composer", async () => {
    const onEscape = vi.fn();
    const outsideEscape = vi.fn();
    const onWindowKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") outsideEscape();
    };
    await render(<Harness onEscape={onEscape} />);
    window.addEventListener("keydown", onWindowKeyDown);
    try {
      keydown("@");
      await act(async () => {});
      expect(mentionListbox()).not.toBeNull();

      keydown("Escape");
      await act(async () => {});
      expect(mentionListbox()).toBeNull();
      expect(onEscape).not.toHaveBeenCalled();
      // Nothing outside the composer may read this Escape as "leave".
      expect(outsideEscape).not.toHaveBeenCalled();

      keydown("Escape");
      expect(onEscape).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener("keydown", onWindowKeyDown);
    }
  });

  it("leaves Escape to an input method that is composing", async () => {
    const onEscape = vi.fn();
    await render(<Harness onEscape={onEscape} />);

    keydown("Escape", { isComposing: true });
    expect(onEscape).not.toHaveBeenCalled();

    keydown("Escape");
    expect(onEscape).toHaveBeenCalledTimes(1);
  });

  it("opens the picker from the toolbar button", async () => {
    let state = { value: "", mentions: [] as ReviewMention[] };
    await render(
      <Harness showCommentTools onState={(next) => (state = next)} />,
    );
    const mentionButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Mention someone"]',
    );
    expect(mentionButton).toBeTruthy();
    await act(async () => mentionButton!.click());
    await act(async () => {});
    expect(state.value).toBe("@");
    expect(mentionOptionLabels()).toHaveLength(2);
  });

  it("selects a mention with the pointer", async () => {
    let state = { value: "", mentions: [] as ReviewMention[] };
    await render(<Harness onState={(next) => (state = next)} />);
    keydown("@");
    await act(async () => {});
    await act(async () => mentionOption("Alice").click());
    expect(state.value).toBe("@Alice");
    expect(state.mentions).toEqual([alice]);
  });

  it("separates text typed after a person's mention chip", async () => {
    let state = { value: "", mentions: [] as ReviewMention[] };
    await render(<Harness onState={(next) => (state = next)} />);
    keydown("@");
    await act(async () => {});
    await act(async () => mentionOption("Alice").click());
    typeText("check");
    expect(state.value).toBe("@Alice check");
    expect(state.mentions).toEqual([alice]);
  });

  it("separates text typed after an agent mention chip", async () => {
    let state = { value: "", mentions: [] as ReviewMention[] };
    await render(
      <Harness
        mentionOptions={[{ label: "agent", id: "agent:default", email: null }]}
        onState={(next) => (state = next)}
      />,
    );
    keydown("@");
    await act(async () => {});
    await act(async () => mentionOption("agent").click());
    typeText("hi");
    expect(state.value).toBe("@agent hi");
  });

  it("keeps punctuation typed after an agent mention chip adjacent", async () => {
    let state = { value: "", mentions: [] as ReviewMention[] };
    await render(
      <Harness
        mentionOptions={[{ label: "agent", id: "agent:default", email: null }]}
        onState={(next) => (state = next)}
      />,
    );
    keydown("@");
    await act(async () => {});
    await act(async () => mentionOption("agent").click());
    typeText(",");
    expect(state.value).toBe("@agent,");
  });

  it("keeps existing punctuation after an inserted agent mention", async () => {
    let state = { value: "", mentions: [] as ReviewMention[] };
    await render(
      <Harness
        mentionOptions={[{ label: "agent", id: "agent:default", email: null }]}
        onState={(next) => (state = next)}
      />,
    );
    keydown("@");
    await act(async () => {});
    act(() => {
      const { state: editorState, view } = editorDom().editor;
      view.dispatch(editorState.tr.insertText(","));
      editorDom().editor.commands.setTextSelection(2);
    });
    await act(async () => {});
    expect(mentionOptionLabels()).toContain("agent");
    await act(async () => mentionOption("agent").click());
    expect(state.value).toBe("@agent,");
  });

  it("replaces the full typed mention token and submits only its metadata", async () => {
    let state = { value: "", mentions: [alice] as ReviewMention[] };
    await render(
      <Harness
        initialMentions={[alice]}
        showCommentTools
        onState={(next) => (state = next)}
      />,
    );
    keydown("@");
    typeText("ali");
    await act(async () => {});
    expect(mentionOptionLabels().some((label) => label.includes("Bob"))).toBe(
      false,
    );
    await act(async () => mentionOption("Alice").click());
    expect(state.value).toBe("@Alice");
    expect(state.mentions).toEqual([alice]);
  });

  it("drops a replaced mention from the metadata", async () => {
    let state = { value: "@Alice", mentions: [alice] as ReviewMention[] };
    await render(
      <Harness
        initialValue="@Alice"
        initialMentions={[alice]}
        showCommentTools
        onState={(next) => (state = next)}
      />,
    );
    expect(
      container.querySelector("[data-review-mention-chip]")?.textContent,
    ).toBe("@Alice");
    act(() => {
      editorDom().editor.commands.selectAll();
    });
    keydown("@");
    typeText("bo");
    await act(async () => {});
    await act(async () => mentionOption("Bob").click());
    expect(state.value).toBe("@Bob");
    expect(state.mentions).toEqual([bob]);
  });

  it("ignores composing @ keys and email address boundaries", async () => {
    const onChange = vi.fn();
    async function renderValue(value: string) {
      await render(
        <ReviewCommentComposer
          value={value}
          onChange={onChange}
          onSubmit={() => {}}
          mentionOptions={[alice]}
        />,
      );
    }
    async function atKeyAfter(value: string) {
      await renderValue(value);
      const end = editorDom().editor.state.doc.content.size - 1;
      placeCaret(end);
      return keydown("@");
    }

    await renderValue("");
    const composing = keydown("@", { isComposing: true });
    expect(composing.defaultPrevented).toBe(false);
    const legacyComposing = new KeyboardEvent("keydown", {
      key: "@",
      bubbles: true,
      cancelable: true,
    });
    Object.defineProperty(legacyComposing, "keyCode", { value: 229 });
    act(() => {
      editorDom().dispatchEvent(legacyComposing);
    });
    expect(legacyComposing.defaultPrevented).toBe(false);
    expect(onChange).not.toHaveBeenCalled();

    expect((await atKeyAfter("email")).defaultPrevented).toBe(false);
    expect((await atKeyAfter("café")).defaultPrevented).toBe(false);
    expect((await atKeyAfter("𝒜")).defaultPrevented).toBe(false);
    expect((await atKeyAfter("alice+")).defaultPrevented).toBe(false);
    expect(onChange).not.toHaveBeenCalled();

    expect((await atKeyAfter("Hi,")).defaultPrevented).toBe(true);
    expect(onChange).toHaveBeenCalledWith("Hi,@");
  });

  it("moves and extends a selection to either end of a multiline comment", async () => {
    const onState = vi.fn();
    await render(
      <Harness
        initialValue={"Intro\n\n- [x] done"}
        preserveMarkdown
        onState={onState}
      />,
    );
    const { editor } = editorDom();
    const end = editor.state.doc.content.size - 1;
    focusEditor();
    placeCaret(3);
    expect(
      keydown("Home", { ctrlKey: true, shiftKey: true }).defaultPrevented,
    ).toBe(true);
    expect(editor.state.selection).toMatchObject({ anchor: 3, head: 1 });
    keydown("End", { ctrlKey: true, shiftKey: true });
    expect(editor.state.selection).toMatchObject({ anchor: 3, head: end });
    keydown("End", { ctrlKey: true });
    expect(editor.state.selection).toMatchObject({ anchor: end, head: end });
    keydown("Home", { ctrlKey: true, isComposing: true });
    expect(editor.state.selection.head).toBe(end);
    keydown("Home", { ctrlKey: true });
    expect(editor.state.selection).toMatchObject({ anchor: 1, head: 1 });
    typeText("New ");
    expect(onState).toHaveBeenLastCalledWith({
      value: "New Intro\n\n- [x] done",
      mentions: [],
    });
  });

  it("keeps a caret placed before automatic focus in a Markdown edit", async () => {
    const onState = vi.fn();
    const draft = (autoFocus: boolean) => (
      <Harness
        initialValue={"Intro\n\n- [x] done"}
        onState={onState}
        initialCaret="end"
        preserveMarkdown
        autoFocus={autoFocus}
      />
    );
    await render(draft(false));
    focusEditor();
    placeCaret(1);
    await render(draft(true));
    typeText("New ");
    expect(editorDom().editor.state.doc.firstChild?.textContent).toBe(
      "New Intro",
    );
    expect(onState).toHaveBeenLastCalledWith({
      value: "New Intro\n\n- [x] done",
      mentions: [],
    });
  });

  it("keeps a mail link out of the ordered recipients for a same-name tag", async () => {
    const prefix = "@[Sam](mailto:first@example.com) and ";
    const second = { label: "Sam", email: "second@example.com" };
    const positioned = { ...second, at: prefix.length };
    const onMentionsChange = vi.fn();
    const onChange = vi.fn();
    await render(
      <Harness
        initialValue={prefix + "@Sam"}
        initialMentions={[positioned]}
        mentionTracking="chips"
        onChange={onChange}
        onMentionsChange={onMentionsChange}
      />,
    );
    placeCaret(editorDom().editor.state.doc.content.size - 1);
    typeText("!");
    expect(onChange).toHaveBeenLastCalledWith(prefix + "@Sam!");
    expect(onMentionsChange).toHaveBeenLastCalledWith([second]);
  });

  it("separates adjacent chips for a person and a T3 agent after deleting the space", async () => {
    const agent = { label: "Bob", id: "agent:t3:codex:thread", email: null };
    const onChange = vi.fn();
    const onMentionsChange = vi.fn();
    await render(
      <Harness
        initialValue="@Alice @Bob"
        initialMentions={[alice, agent]}
        mentionTracking="chips"
        onChange={onChange}
        onMentionsChange={onMentionsChange}
      />,
    );
    act(() => {
      const { view, state } = editorDom().editor;
      view.dispatch(state.tr.delete(2, 3));
    });
    expect(onChange).toHaveBeenLastCalledWith("@Alice @Bob");
    expect(onMentionsChange).toHaveBeenLastCalledWith([alice, agent]);
  });

  it("pastes an unknown T3 agent as text alongside a working person chip", async () => {
    const onState = vi.fn();
    await render(<Harness mentionTracking="chips" onState={onState} />);
    await act(async () => {
      editorDom().editor.view.pasteHTML(
        '<p><span data-review-mention label="Bob" id="agent:t3:codex:thread"></span> and <span data-review-mention label="Alice" email="alice@example.com"></span></p>',
      );
    });
    expect(onState).toHaveBeenLastCalledWith({
      value: "@Bob and @Alice",
      mentions: [alice],
    });
    const chips = container.querySelectorAll("[data-review-mention-chip]");
    expect(chips).toHaveLength(1);
    expect(chips.item(0).textContent).toBe("@Alice");
  });

  it("keeps the second Sam when deleting the first chip with the same name", async () => {
    const onMentionsChange = vi.fn();
    const first = { label: "Sam", email: "first@example.com", at: 0 };
    const second = { label: "Sam", email: "second@example.com", at: 5 };
    await render(
      <Harness
        initialValue="@Sam @Sam"
        initialMentions={[first, second]}
        mentionTracking="chips"
        onMentionsChange={onMentionsChange}
      />,
    );
    expect(
      container.querySelectorAll("[data-review-mention-chip]"),
    ).toHaveLength(2);
    act(() => {
      const { view, state } = editorDom().editor;
      view.dispatch(state.tr.delete(1, 3));
    });
    expect(onMentionsChange).toHaveBeenLastCalledWith([
      { label: "Sam", email: second.email },
    ]);
  });

  it("reports every chip in reading order when adding an agent before a namesake", async () => {
    const onMentionsChange = vi.fn();
    const person = { label: "Sam", email: "sam@example.com" };
    const agent = { label: "Sam", id: "agent:sam", email: null };
    await render(
      <Harness
        initialValue="see @Sam"
        initialMentions={[person]}
        mentionOptions={[agent]}
        mentionTracking="chips"
        onMentionsChange={onMentionsChange}
      />,
    );
    placeCaret(1);
    keydown("@");
    await act(async () => {});
    await act(async () => mentionOption("Sam").click());
    expect(onMentionsChange).toHaveBeenLastCalledWith([agent, person]);
  });

  it("updates the same person's position when only the mention offset changes", async () => {
    const draft = (at: number) => (
      <Harness
        initialValue="@Sam @Sam"
        mentions={[{ label: "Sam", email: "sam@example.com", at }]}
        mentionTracking="chips"
      />
    );
    await render(draft(0));
    expect(editorDom().editor.state.doc.firstChild?.firstChild?.type.name).toBe(
      "reviewMention",
    );
    await render(draft(5));
    const paragraph = editorDom().editor.state.doc.firstChild;
    expect(paragraph?.firstChild?.text).toBe("@Sam ");
    expect(paragraph?.lastChild?.type.name).toBe("reviewMention");
  });

  it("changes only the addressed agent and keeps the person with the same name", async () => {
    const composer = createRef<ReviewCommentComposerHandle>();
    const agent = { label: "Sam", id: "agent:recipient", at: 0 };
    const person = { label: "Sam", email: "sam@example.com", at: 9 };
    const onMentionsChange = vi.fn();
    const onChange = vi.fn();
    await render(
      <Harness
        composerRef={composer}
        initialValue="@Sam ask @Sam"
        initialMentions={[agent, person]}
        mentionTracking="chips"
        onMentionsChange={onMentionsChange}
        onChange={onChange}
      />,
    );
    placeCaret(4);
    const recipient = { label: "Reviewer", id: "agent:recipient", email: null };
    await act(async () => {
      composer.current?.replaceMention("agent:recipient", recipient);
    });
    expect(onChange).toHaveBeenCalledWith("@Reviewer ask @Sam");
    expect(onMentionsChange).toHaveBeenLastCalledWith([
      recipient,
      { label: "Sam", email: person.email },
    ]);
    expect(composer.current?.getSelection()?.start).toBe(4);
    await act(async () => {
      composer.current?.replaceMention("agent:recipient", null);
    });
    expect(onMentionsChange).toHaveBeenLastCalledWith([
      { label: "Sam", email: person.email },
    ]);
  });

  it("inserts one recipient into a draft and ignores identical updates", async () => {
    const composer = createRef<ReviewCommentComposerHandle>();
    const onChange = vi.fn();
    function Draft() {
      const [text, setText] = useState("Review this");
      return (
        <Harness
          composerRef={composer}
          value={text}
          onChange={(next) => {
            setText(next);
            onChange(next);
          }}
          mentionTracking="chips"
        />
      );
    }
    await render(<Draft />);
    const mention = { label: "Sam", id: "agent:recipient" };
    await act(async () => {
      composer.current?.replaceMention(mention.id, mention);
    });
    await act(async () => {
      composer.current?.replaceMention(mention.id, mention);
    });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("Review this @Sam");
    expect(
      container.querySelectorAll("[data-review-mention-chip]"),
    ).toHaveLength(1);
  });

  it("keeps the new recipient out of a code block at the end of the comment", async () => {
    const composer = createRef<ReviewCommentComposerHandle>();
    const onState = vi.fn();
    await render(
      <Harness
        composerRef={composer}
        initialValue={"```\ncode\n```"}
        onState={onState}
        mentionTracking="chips"
      />,
    );
    await act(async () => {
      composer.current?.replaceMention("agent:recipient", {
        label: "Reviewer",
      });
    });
    expect(editorDom().querySelector("pre")?.textContent).toBe("code");
    expect(
      editorDom().querySelector("p [data-review-mention-chip]")?.textContent,
    ).toContain("@Reviewer");
    expect(onState).toHaveBeenLastCalledWith({
      value: expect.stringContaining("@Reviewer"),
      mentions: [{ label: "Reviewer", id: "agent:recipient", email: null }],
    });
  });

  it("follows an external value and renders known mentions as chips", async () => {
    await render(
      <ReviewCommentComposer
        value="Hi @Alice and @Alicia"
        mentions={[alice]}
        onChange={() => {}}
        onSubmit={() => {}}
      />,
    );
    const chips = container.querySelectorAll("[data-review-mention-chip]");
    expect(chips).toHaveLength(1);
    expect(editorDom().textContent).toContain("@Alicia");

    await render(
      <ReviewCommentComposer
        value=""
        mentions={[]}
        onChange={() => {}}
        onSubmit={() => {}}
      />,
    );
    expect(
      container.querySelectorAll("[data-review-mention-chip]"),
    ).toHaveLength(0);
    expect(editorDom().textContent).toBe("");
  });

  it("chips the people a comment mentions when they load after its text", async () => {
    const onChange = vi.fn();
    const box = (mentions: ReviewMention[]) => (
      <ReviewCommentComposer
        value="Hi @Alice, and more"
        mentions={mentions}
        onChange={onChange}
        onSubmit={() => {}}
      />
    );
    await render(box([]));
    expect(
      container.querySelectorAll("[data-review-mention-chip]"),
    ).toHaveLength(0);
    // After "and".
    placeCaret(15);

    await render(box([alice]));

    expect(
      container.querySelector("[data-review-mention-chip]")?.textContent,
    ).toBe("@Alice");
    // "Hi ", the chip and ", and": the caret holds its place in the text.
    expect(editorDom().editor.state.selection.from).toBe(10);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("opens a mail-link mention as a chip, and saves it as written", async () => {
    const onChange = vi.fn();
    await render(
      <ReviewCommentComposer
        value="Ask @[Alex Kim](mailto:alex%40example.com) first"
        mentions={[]}
        onChange={onChange}
        onSubmit={() => {}}
      />,
    );
    expect(
      container.querySelector("[data-review-mention-chip]")?.textContent,
    ).toBe("@Alex Kim");

    placeCaret(editorDom().editor.state.doc.content.size - 1);
    typeText("!");

    expect(onChange).toHaveBeenLastCalledWith(
      "Ask @[Alex Kim](mailto:alex%40example.com) first!",
    );
  });

  describe("mention combobox", () => {
    // A `role="textbox"` does not allow these, and axe reports them as critical.
    function expectTextboxOmitsPopupState(dom: HTMLElement) {
      expect(dom.hasAttribute("aria-expanded")).toBe(false);
      expect(dom.hasAttribute("aria-haspopup")).toBe(false);
    }

    it("tells assistive technology about the list on the editor itself", async () => {
      await render(<Harness />);
      const dom = editorDom();
      expect(dom.getAttribute("role")).toBe("textbox");
      expect(dom.getAttribute("aria-autocomplete")).toBe("list");
      expectTextboxOmitsPopupState(dom);
      expect(dom.hasAttribute("aria-controls")).toBe(false);
      expect(dom.hasAttribute("aria-activedescendant")).toBe(false);

      focusEditor();
      keydown("@");
      await act(async () => {});
      const listbox = mentionListbox();
      expect(listbox).not.toBeNull();
      expect(listbox?.getAttribute("aria-label")).toBe("Mention someone");
      expect(dom.getAttribute("aria-autocomplete")).toBe("list");
      expectTextboxOmitsPopupState(dom);
      expect(dom.getAttribute("aria-controls")).toBe(listbox?.id);
      expect(document.getElementById(listbox?.id ?? "")).toBe(listbox);

      const options = mentionOptionElements();
      const ids = options.map((option) => option.id);
      expect(ids.every(Boolean)).toBe(true);
      expect(new Set(ids).size).toBe(options.length);
      for (const option of options) {
        expect(listbox?.contains(option)).toBe(true);
      }
      expect(dom.getAttribute("aria-activedescendant")).toBe(ids[0]);
      expect(options.map((o) => o.getAttribute("aria-selected"))).toEqual([
        "true",
        "false",
      ]);

      keydown("ArrowDown");
      expect(dom.getAttribute("aria-activedescendant")).toBe(ids[1]);
      expect(options.map((o) => o.getAttribute("aria-selected"))).toEqual([
        "false",
        "true",
      ]);
      keydown("ArrowDown");
      expect(dom.getAttribute("aria-activedescendant")).toBe(ids[0]);
      keydown("ArrowUp");
      expect(dom.getAttribute("aria-activedescendant")).toBe(ids[1]);

      keydown("Escape");
      await act(async () => {});
      expectTextboxOmitsPopupState(dom);
      expect(dom.hasAttribute("aria-controls")).toBe(false);
      expect(dom.hasAttribute("aria-activedescendant")).toBe(false);
    });

    it("leaves the editor a plain textbox when there is nobody to mention", async () => {
      await render(<Harness mentionOptions={[]} />);
      const dom = editorDom();
      expect(dom.getAttribute("role")).toBe("textbox");
      for (const name of [
        "aria-autocomplete",
        "aria-haspopup",
        "aria-expanded",
        "aria-controls",
        "aria-activedescendant",
      ]) {
        expect(dom.hasAttribute(name)).toBe(false);
      }
    });

    it("names the highlighted person without moving focus out of the editor", async () => {
      const focusTargets: EventTarget[] = [];
      const recordFocus = (event: Event) => {
        if (event.target) focusTargets.push(event.target);
      };
      await render(<Harness showCommentTools />);
      const dom = editorDom();
      focusEditor();
      document.addEventListener("focusin", recordFocus);
      try {
        keydown("@");
        await act(async () => {});
        // Anything deferred (a focus bounce through requestAnimationFrame, say)
        // has run by now.
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 50));
        });
        expect(mentionListbox()).not.toBeNull();
        expect(document.activeElement).toBe(dom);

        keydown("ArrowDown");
        typeText("b");
        await act(async () => {});
        expect(document.activeElement).toBe(dom);
        expect(mentionOptionLabels()).toHaveLength(1);

        const bobOption = mentionOption("Bob");
        const press = new MouseEvent("mousedown", {
          bubbles: true,
          cancelable: true,
        });
        bobOption.dispatchEvent(press);
        expect(press.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(dom);

        await act(async () => bobOption.click());
        expect(mentionListbox()).toBeNull();
        expect(document.activeElement).toBe(dom);

        const mentionButton = container.querySelector<HTMLButtonElement>(
          'button[aria-label="Mention someone"]',
        );
        await act(async () => mentionButton?.click());
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 50));
        });
        expect(mentionListbox()).not.toBeNull();
        expect(document.activeElement).toBe(dom);
      } finally {
        document.removeEventListener("focusin", recordFocus);
      }
      expect(focusTargets.every((target) => target === dom)).toBe(true);
    });

    it("selects the highlighted option with Enter or Tab and by click", async () => {
      let state = { value: "", mentions: [] as ReviewMention[] };
      await render(<Harness onState={(next) => (state = next)} />);
      focusEditor();

      keydown("@");
      await act(async () => {});
      keydown("ArrowDown");
      const tab = keydown("Tab");
      await act(async () => {});
      expect(tab.defaultPrevented).toBe(true);
      expect(state).toEqual({ value: "@Bob", mentions: [bob] });
      expectTextboxOmitsPopupState(editorDom());
      expect(document.activeElement).toBe(editorDom());

      typeText(" ");
      keydown("@");
      await act(async () => {});
      expect(mentionOption("Alice").getAttribute("aria-selected")).toBe("true");
      const bobOption = mentionOption("Bob");
      act(() => {
        bobOption.dispatchEvent(
          new PointerEvent("pointermove", { bubbles: true }),
        );
      });
      expect(editorDom().getAttribute("aria-activedescendant")).toBe(
        bobOption.id,
      );
      expect(bobOption.getAttribute("aria-selected")).toBe("true");
      await act(async () => bobOption.click());
      expect(state.value).toBe("@Bob @Bob");
      expect(document.activeElement).toBe(editorDom());
    });

    it("closes on a press outside the field but not inside it", async () => {
      await render(<Harness />);
      focusEditor();
      keydown("@");
      await act(async () => {});
      // Radix arms its outside-press listener on the next tick.
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
      });

      // Radix settles a press outside on the click that completes it.
      const press = async (target: HTMLElement) => {
        await act(async () => {
          target.dispatchEvent(
            new PointerEvent("pointerdown", { bubbles: true, button: 0 }),
          );
          target.dispatchEvent(
            new MouseEvent("click", { bubbles: true, button: 0 }),
          );
        });
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 10));
        });
      };

      await press(editorDom());
      expect(mentionListbox()).not.toBeNull();

      await press(document.body);
      expect(mentionListbox()).toBeNull();
      expectTextboxOmitsPopupState(editorDom());
      expect(editorDom().hasAttribute("aria-controls")).toBe(false);
    });

    it("closes when focus moves out of the editor", async () => {
      await render(<Harness />);
      const elsewhere = document.createElement("button");
      document.body.appendChild(elsewhere);
      try {
        focusEditor();
        keydown("@");
        await act(async () => {});
        expect(mentionListbox()).not.toBeNull();

        await act(async () => elsewhere.focus());
        expect(mentionListbox()).toBeNull();
        expectTextboxOmitsPopupState(editorDom());
        expect(editorDom().hasAttribute("aria-controls")).toBe(false);
      } finally {
        elsewhere.remove();
      }
    });

    it("announces an empty result in a polite live region that is always mounted", async () => {
      await render(<Harness noMentionsLabel="Nobody matches" />);
      const region = liveRegion();
      expect(region.getAttribute("aria-live")).toBe("polite");
      expect(region.className).toContain("sr-only");
      expect(region.textContent).toBe("");

      focusEditor();
      keydown("@");
      await act(async () => {});
      expect(liveRegion()).toBe(region);
      expect(region.textContent).toBe("");

      typeText("zzz");
      await act(async () => {});
      expect(liveRegion()).toBe(region);
      expect(region.textContent).toBe("Nobody matches");
      // Nothing to choose from, so there is no listbox to point at.
      expect(mentionListbox()).toBeNull();
      expectTextboxOmitsPopupState(editorDom());
      expect(editorDom().hasAttribute("aria-controls")).toBe(false);

      keydown("Escape");
      await act(async () => {});
      expect(region.textContent).toBe("");
      expect(document.activeElement).toBe(editorDom());
    });

    it("keeps the @ in the chip for people and agents without changing the submitted text", async () => {
      const sam = { label: "Sam", email: "sam@example.com" };
      const claude = { label: "Claude", id: "agent:claude" };
      let state = { value: "", mentions: [] as ReviewMention[] };
      await render(
        <Harness
          initialValue="Hi @Sam and @Claude"
          initialMentions={[sam, claude]}
          onState={(next) => (state = next)}
        />,
      );
      const chips = Array.from(
        container.querySelectorAll("[data-review-mention-chip]"),
      );
      expect(chips.map((chip) => chip.textContent)).toEqual([
        "@Sam",
        "@Claude",
      ]);
      expect(editorDom().textContent).toBe("Hi @Sam and @Claude");

      placeCaret(editorDom().editor.state.doc.content.size - 1);
      typeText("!");
      expect(state.value).toBe("Hi @Sam and @Claude!");
    });
  });
});
