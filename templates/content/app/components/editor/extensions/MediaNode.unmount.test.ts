// @vitest-environment happy-dom

import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { afterEach, describe, expect, it } from "vitest";

import { AudioNode } from "./AudioNode";
import { ImageNode } from "./ImageNode";
import { VideoNode } from "./VideoNode";

let editor: Editor | null = null;
let element: HTMLDivElement | null = null;

afterEach(() => {
  editor?.destroy();
  editor = null;
  element?.remove();
  element = null;
});

describe("a page's media once its editor's React view unmounts", () => {
  it("draws no image, video or audio that would load its file, and still copies out with each file's address", () => {
    element = document.createElement("div");
    document.body.append(element);
    editor = new Editor({
      element,
      extensions: [StarterKit, ImageNode, VideoNode, AudioNode],
      content: {
        type: "doc",
        content: [
          { type: "paragraph", content: [{ type: "text", text: "Intake" }] },
          { type: "image", attrs: { src: "/api/private-media/chart" } },
          { type: "video", attrs: { src: "/api/private-media/clip" } },
          { type: "audio", attrs: { src: "/api/private-media/note" } },
        ],
      },
    });

    editor.view.setProps({ nodeViews: {} });

    expect(element.textContent).toBe("Intake");
    expect(element.querySelectorAll("img, video, audio, [src]")).toHaveLength(
      0,
    );
    const html = editor.getHTML();
    expect(html).toContain('src="/api/private-media/chart"');
    expect(html).toContain('src="/api/private-media/clip"');
    expect(html).toContain('src="/api/private-media/note"');
  });
});
