import { describe, expect, it } from "vitest";

import { clipEmbedBlockRaw } from "./clip-embed-block";
import {
  contentFormCanvasClips,
  contentFormLinkCanvas,
  withContentFormMediaLinks,
} from "./form-link-canvas";
import { formQuestionBlockRaw } from "./form-question-block";

const RECORDING = "rec_0123456789abcdef";
const IMAGE = "11111111-2222-4333-8444-555555555555";
const OTHER_IMAGE = "99999999-2222-4333-8444-555555555555";

function canvas(...lines: string[]) {
  return lines.join("\n\n");
}

describe("contentFormLinkCanvas", () => {
  it("leaves a page with only text, media and asked questions as written", () => {
    const content = canvas(
      "Tell us how you slept.",
      "## About you",
      `![Sleep diary](/api/private-media/${IMAGE})`,
      clipEmbedBlockRaw("clip-1", { recordingId: RECORDING, origin: "upload" }),
      formQuestionBlockRaw("q-name", { propertyId: "name", required: true }),
    );
    expect(contentFormLinkCanvas(content, ["name"])).toBe(content);
  });

  it("drops what names other pages, collections, people or columns", () => {
    const content = canvas(
      "Tell us how you slept.",
      '<database url="https://content.example/page/secretdb">Participants</database>',
      'Ask <mention-page url="https://content.example/page/row-1">Dana\'s notes</mention-page> first.',
      'Cc <mention-user url="user://dana@example.com">Dana</mention-user>.',
      formQuestionBlockRaw("q-name", { propertyId: "name", required: true }),
      formQuestionBlockRaw("q-secret", {
        propertyId: "secret-margin",
        required: false,
      }),
    );
    const shown = contentFormLinkCanvas(content, ["name"]);
    expect(shown).toContain("Tell us how you slept.");
    expect(shown).toContain('propertyId="name"');
    for (const hidden of [
      "secretdb",
      "Participants",
      "row-1",
      "Dana's notes",
      "dana@example.com",
      "secret-margin",
    ]) {
      expect(shown).not.toContain(hidden);
    }
  });
});

describe("contentFormCanvasClips", () => {
  it("lists the Clips a page plays", () => {
    const content = canvas(
      "Watch this first.",
      clipEmbedBlockRaw("clip-1", { recordingId: RECORDING, origin: "link" }),
    );
    expect([...contentFormCanvasClips(content)]).toEqual([RECORDING]);
    expect(contentFormCanvasClips("No clips here.").size).toBe(0);
  });
});

describe("withContentFormMediaLinks", () => {
  it("points each private image at its own link and leaves the rest", () => {
    const content = canvas(
      `![Diary](/api/private-media/${IMAGE})`,
      `![Other](/api/private-media/${OTHER_IMAGE})`,
    );
    const shown = withContentFormMediaLinks(content, [
      {
        src: `/api/private-media/${IMAGE}`,
        url: `https://content.example/api/private-media/${IMAGE}?agent_access=one`,
      },
    ]);
    expect(shown).toContain(`${IMAGE}?agent_access=one`);
    expect(shown).toContain(`(/api/private-media/${OTHER_IMAGE})`);
    expect(withContentFormMediaLinks(content, [])).toBe(content);
  });
});
