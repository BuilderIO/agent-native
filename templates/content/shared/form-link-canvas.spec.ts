import { describe, expect, it } from "vitest";

import { clipEmbedBlockRaw } from "./clip-embed-block";
import {
  contentFormCanvasClips,
  contentFormCanvasMediaIds,
  contentFormLinkCanvas,
  withContentFormMediaLinks,
  withoutUngrantedContentFormMedia,
} from "./form-link-canvas";
import { formQuestionBlockRaw } from "./form-question-block";
import { linkCardBlockRaw } from "./link-card-block";

const RECORDING = "rec_0123456789abcdef";
const OTHER_RECORDING = "rec_fedcba9876543210";
const IMAGE = "11111111-2222-4333-8444-555555555555";
const OTHER_IMAGE = "99999999-2222-4333-8444-555555555555";
const APP = "https://content.example";

function canvas(...lines: string[]) {
  return lines.join("\n\n");
}

describe("contentFormLinkCanvas", () => {
  it("leaves a page with only text, media and asked questions as written", async () => {
    const content = canvas(
      "Tell us how you slept.",
      "## About you",
      `![Sleep diary](/api/private-media/${IMAGE})`,
      clipEmbedBlockRaw("clip-1", { recordingId: RECORDING, origin: "upload" }),
      formQuestionBlockRaw("q-name", { propertyId: "name", required: true }),
    );
    await expect(contentFormLinkCanvas(content, ["name"], APP)).resolves.toBe(
      content,
    );
  });

  it("drops what names other pages, collections, people or columns", async () => {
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
    const shown = await contentFormLinkCanvas(content, ["name"], APP);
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

  it("keeps a link's words but not its target when it points into Content, and keeps links that leave it", async () => {
    const content = canvas(
      "Read [the intake notes](/page/row-1), [the board](https://content.example/p/board-1), [settings](/settings) and [the team page](https://content.example/team).",
      'Then <span color="red" href="/page/row-2">check this</span> and see [our guide](https://sleep.example/guide) or [email us](mailto:lab@sleep.example).',
    );
    const shown = await contentFormLinkCanvas(content, [], APP);
    expect(shown).toContain(
      "Read the intake notes, the board, settings and the team page.",
    );
    expect(shown).toContain("check this");
    expect(shown).toContain("[our guide](https://sleep.example/guide)");
    expect(shown).toContain("[email us](mailto:lab@sleep.example)");
    for (const hidden of ["row-1", "row-2", "board-1", "/settings", "/team"]) {
      expect(shown).not.toContain(hidden);
    }
  });

  it("drops bookmarks and cards into Content, and keeps only the attributes an outside bookmark shows", async () => {
    const content = canvas(
      '<bookmark url="https://content.example/page/secret-row">Recruitment board</bookmark>',
      `<file src="/api/private-media/${IMAGE}">consent.pdf</file>`,
      '<bookmark url="https://sleep.example/guide" data-agent-native-document-id="secret-doc">Sleep guide</bookmark>',
      linkCardBlockRaw("card-1", {
        app: "clips",
        url: "https://clips.agent-native.com/r/rec_0123456789abcdef",
      }),
      '<LinkCard id="card-2" app="clips" url="/page/secret-card" />',
    );
    const shown = await contentFormLinkCanvas(content, [], APP);
    expect(shown).toContain("Sleep guide");
    expect(shown).toContain("https://sleep.example/guide");
    expect(shown).toContain("card-1");
    for (const hidden of [
      "secret-row",
      "Recruitment board",
      "consent.pdf",
      "secret-doc",
      "secret-card",
    ]) {
      expect(shown).not.toContain(hidden);
    }
  });

  it("keeps only Clips whose block data the Clip player would accept", async () => {
    const content = canvas(
      clipEmbedBlockRaw("clip-1", { recordingId: RECORDING, origin: "link" }),
      `<ClipEmbed id="clip-2" recordingId="${OTHER_RECORDING}" origin="borrowed" />`,
    );
    const shown = await contentFormLinkCanvas(content, [], APP);
    expect(shown).toContain(RECORDING);
    expect(shown).not.toContain(OTHER_RECORDING);
  });
});

describe("contentFormCanvasClips", () => {
  it("lists the Clips a page plays, read the way the Clip player reads them", async () => {
    const content = canvas(
      "Watch this first.",
      clipEmbedBlockRaw("clip-1", { recordingId: RECORDING, origin: "link" }),
      `<ClipEmbed id="clip-2" recordingId="${OTHER_RECORDING}" origin="borrowed" />`,
    );
    expect([...(await contentFormCanvasClips(content))]).toEqual([RECORDING]);
    expect((await contentFormCanvasClips("No clips here.")).size).toBe(0);
  });
});

describe("the private images a form's link shows", () => {
  const content = canvas(
    `![Diary](/api/private-media/${IMAGE})`,
    `![Borrowed scan](/api/private-media/${OTHER_IMAGE})`,
    `![Lookalike](https://cdn.example/api/private-media/${OTHER_IMAGE})`,
    "![Moon](https://cdn.example/moon.png)",
    `The path /api/private-media/${OTHER_IMAGE} is only text here.`,
  );

  it("asks links only for the private images the page shows", () => {
    expect(contentFormCanvasMediaIds(content)).toEqual([IMAGE, OTHER_IMAGE]);
  });

  it("drops a private image the reader got no link for, and keeps outside images", () => {
    const shown = withoutUngrantedContentFormMedia(content, [
      `/api/private-media/${IMAGE}`,
    ]);
    expect(shown).toContain(`(/api/private-media/${IMAGE})`);
    expect(shown).toContain("(https://cdn.example/moon.png)");
    expect(shown).not.toContain("Borrowed scan");
    expect(shown).not.toContain("Lookalike");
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

  it("replaces only an image whose whole source is the granted one", () => {
    const content = canvas(
      `![Outside](https://cdn.example/proxy?u=/api/private-media/${IMAGE})`,
      `See [the original](https://cdn.example/api/private-media/${IMAGE}).`,
    );
    const shown = withContentFormMediaLinks(content, [
      {
        src: `/api/private-media/${IMAGE}`,
        url: `https://content.example/api/private-media/${IMAGE}?agent_access=one`,
      },
    ]);
    expect(shown).not.toContain("agent_access");
  });
});
