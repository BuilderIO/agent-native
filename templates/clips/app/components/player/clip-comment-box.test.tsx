// @vitest-environment happy-dom
// oracle-change(templates/clips/app/components/player/comment-composer.test.tsx): the textarea box is deleted; its mention, Enter and IME tests moved here against the kit box, and its textarea Markdown shortcuts are the kit's own

import type { ReviewMention } from "@agent-native/core/review/types";
import { CommentBody } from "@agent-native/toolkit/app/review";
import React, { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  ClipCommentBox,
  clipCommentMentions,
  clipReviewMentions,
} from "./clip-comment-box";
import {
  boxSendButton,
  commentBox,
  mentionInBox,
  pressInBox,
  typeInBox,
} from "./comment-box-test-helpers";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@agent-native/core/client/use-avatar", () => ({
  useAvatarUrl: () => null,
}));

const members = [
  { email: "mcastillo@example.com", name: "Michael Castillo" },
  { email: "mwang@example.com", name: "Michael Wang" },
  { email: "mjohnson@example.com", name: null },
];

describe("ClipCommentBox", () => {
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

  function renderBox({
    onSubmit = vi.fn(),
    onEscape = vi.fn(),
  }: { onSubmit?: () => void; onEscape?: () => void } = {}) {
    const state = { value: "", mentions: [] as ReviewMention[] };
    function Harness() {
      const [value, setValue] = useState("");
      const [mentions, setMentions] = useState<ReviewMention[]>([]);
      state.value = value;
      state.mentions = mentions;
      return (
        <ClipCommentBox
          value={value}
          onChange={setValue}
          mentions={mentions}
          onMentionsChange={setMentions}
          members={members}
          onSubmit={onSubmit}
          onEscape={onEscape}
          placeholder="commentsPanel.leaveComment"
          commentLabel="commentsPanel.commentButton"
        />
      );
    }
    act(() => root.render(<Harness />));
    return { box: commentBox("commentsPanel.leaveComment", container), state };
  }

  it("formats Markdown as it is typed and keeps it as Markdown", () => {
    const { box, state } = renderBox();

    typeInBox(box, "_extensively_ and **bold**");

    expect(box.querySelector("em")?.textContent).toBe("extensively");
    expect(box.querySelector("strong")?.textContent).toBe("bold");
    expect(box.textContent).toBe("extensively and bold");
    expect(state.value).toBe("*extensively* and **bold**");

    act(() =>
      root.render(<CommentBody body={state.value} className="posted" />),
    );
    const posted = container.querySelector(".posted");
    expect(posted?.querySelector("em")?.textContent).toBe("extensively");
    expect(posted?.querySelector("strong")?.textContent).toBe("bold");
  });

  it("sends on Enter and Cmd/Ctrl+Enter, but not on Shift+Enter or while composing", () => {
    const onSubmit = vi.fn();
    const { box, state } = renderBox({ onSubmit });

    pressInBox(box, "Enter");
    expect(onSubmit).not.toHaveBeenCalled();
    expect(boxSendButton(box)?.disabled).toBe(true);

    typeInBox(box, "Looks good");
    expect(boxSendButton(box)?.disabled).toBe(false);

    expect(pressInBox(box, "Enter", { shiftKey: true }).defaultPrevented).toBe(
      true,
    );
    expect(onSubmit).not.toHaveBeenCalled();
    typeInBox(box, "next line");
    expect(state.value).toBe("Looks good\nnext line");

    pressInBox(box, "Enter", { isComposing: true, keyCode: 229 });
    expect(onSubmit).not.toHaveBeenCalled();

    expect(pressInBox(box, "Enter").defaultPrevented).toBe(true);
    pressInBox(box, "Enter", { metaKey: true });
    pressInBox(box, "Enter", { ctrlKey: true });
    expect(onSubmit).toHaveBeenCalledTimes(3);
  });

  it("keeps Enter in a list, and sends once the list ends", () => {
    const onSubmit = vi.fn();
    const { box } = renderBox({ onSubmit });

    typeInBox(box, "- first");
    expect(box.querySelector("ul li")?.textContent).toBe("first");
    pressInBox(box, "Enter");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("holds back an empty or blank comment", () => {
    const onSubmit = vi.fn();
    const { box } = renderBox({ onSubmit });

    typeInBox(box, "   ");
    expect(boxSendButton(box)?.disabled).toBe(true);
    pressInBox(box, "Enter");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("leaves Escape to an input method that is composing, then closes", () => {
    const onEscape = vi.fn();
    const { box } = renderBox({ onEscape });

    typeInBox(box, "にほん");
    pressInBox(box, "Escape", { isComposing: true, keyCode: 229 });
    expect(onEscape).not.toHaveBeenCalled();

    pressInBox(box, "Escape");
    expect(onEscape).toHaveBeenCalledTimes(1);
  });

  it("lists the recording's members on @, and the first Escape closes only the list", async () => {
    const onEscape = vi.fn();
    const { box } = renderBox({ onEscape });
    const options = () =>
      Array.from(document.querySelectorAll('[role="option"]')).map(
        (option) => option.textContent,
      );

    pressInBox(box, "@");
    typeInBox(box, "m");
    expect(options()).toHaveLength(3);
    expect(options()[2]).toContain("mjohnson");

    await act(async () => {
      pressInBox(box, "Escape");
    });
    expect(options()).toHaveLength(0);
    expect(onEscape).not.toHaveBeenCalled();

    pressInBox(box, "Escape");
    expect(onEscape).toHaveBeenCalledTimes(1);
  });

  it("turns a picked member into the mention Clips' actions take", async () => {
    const { box, state } = renderBox();

    typeInBox(box, "Ask ");
    pressInBox(box, "@");
    typeInBox(box, "wa");
    await act(async () => {
      pressInBox(box, "ArrowDown");
    });
    await act(async () => {
      pressInBox(box, "Enter");
    });
    typeInBox(box, " to check");

    expect(state.value).toBe("Ask @Michael Wang to check");
    expect(clipCommentMentions(state.value, state.mentions)).toEqual([
      { email: "mwang@example.com", name: "Michael Wang" },
    ]);
  });

  it("names a member without a name by their address", async () => {
    const { box, state } = renderBox();

    await mentionInBox(box, "mjoh", "mjohnson");

    expect(state.value).toBe("@mjohnson");
    expect(clipCommentMentions(state.value, state.mentions)).toEqual([
      { email: "mjohnson@example.com", name: "mjohnson" },
    ]);
  });
});

describe("clipCommentMentions", () => {
  it("leaves a name two picked people share as text", () => {
    expect(
      clipCommentMentions("@Sam and @Lee", [
        { label: "Sam", email: "sam.one@example.com" },
        { label: "Sam", email: "sam.two@example.com" },
        { label: "Lee", email: "lee@example.com" },
      ]),
    ).toEqual([{ email: "lee@example.com", name: "Lee" }]);
  });

  it("skips chips for saved mentions that carry no address", () => {
    expect(
      clipCommentMentions("@Sam and @Lee", [
        ...clipReviewMentions([{ name: "Sam" }]),
        { label: "Lee", email: "lee@example.com" },
      ]),
    ).toEqual([{ email: "lee@example.com", name: "Lee" }]);
  });

  it("drops a picked person whose mention was deleted", () => {
    expect(
      clipCommentMentions("no one here", [
        { label: "Lee", email: "lee@example.com" },
      ]),
    ).toEqual([]);
  });
});
