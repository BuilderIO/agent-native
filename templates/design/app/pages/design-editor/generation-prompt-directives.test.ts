import { appendAgentChatContextToMessage } from "@agent-native/core/shared";
import { DESIGN_MUTATION_REQUIRED_DIRECTIVE } from "@shared/mutation-turn";
import { describe, expect, it } from "vitest";

import {
  ATTACHMENT_ONLY_MESSAGE,
  isAttachmentOnlyGeneration,
  resolveAttachmentOnlyGenerationPrompt,
} from "@/lib/attachment-only-generation";
import {
  agentChatContentFromImages,
  imageAttachmentsFromUploadedFiles,
  MissingVisualImagePayloadError,
} from "@/lib/chat-image-attachments";

import { designFinalResponseGuard } from "../../../server/lib/design-response-guard";
import {
  AFTER_VARIANT_PICK,
  builderDesignEmbedSubmitData,
  designCanvasIntentDirectives,
  designGenerationDirectives,
  designIntakeQuestionDirectives,
  designTemplateRefinementDirectives,
  designVariantGenerationDirectives,
  GENERATED_SCREEN_SNAPSHOT_BEFORE_REPAIR_DIRECTIVE,
  structuralReferenceDirectives,
  variantContentDirective,
} from "./generation-prompt-directives";

describe("isAttachmentOnlyGeneration", () => {
  it("treats SVG-only uploads as attached file context", () => {
    expect(
      isAttachmentOnlyGeneration(ATTACHMENT_ONLY_MESSAGE, [
        {
          type: "image/svg+xml",
          originalName: "logo.svg",
          filename: "logo.svg",
        },
      ]),
    ).toBe(true);
  });
});

describe("imageAttachmentsFromUploadedFiles", () => {
  it("requires a visual payload for every attached image", () => {
    expect(() =>
      imageAttachmentsFromUploadedFiles([
        { type: "image/png", originalName: "reference.png" },
      ]),
    ).toThrow(MissingVisualImagePayloadError);
  });

  it("returns visual image data and ignores non-image files", () => {
    const image = "data:image/png;base64,AAAA";

    expect(
      imageAttachmentsFromUploadedFiles([
        { type: "image/png", originalName: "reference.png", dataUrl: image },
        { type: "application/pdf", originalName: "brief.pdf" },
      ]),
    ).toEqual([image]);
  });
});

describe("agentChatContentFromImages", () => {
  it("puts image data in MCP content alongside the visible user message", () => {
    expect(
      agentChatContentFromImages("Review this screenshot", [
        "data:IMAGE/JPG;base64,AQID",
      ]),
    ).toEqual([
      { type: "text", text: "Review this screenshot" },
      { type: "image", data: "AQID", mimeType: "image/jpeg" },
    ]);
  });

  it("rejects image data the host relay cannot deliver", () => {
    expect(() =>
      agentChatContentFromImages("Review this screenshot", [
        "data:image/bmp;base64,AQID",
      ]),
    ).toThrow(MissingVisualImagePayloadError);
  });
});

describe("attachment-only generation prompt", () => {
  it("keeps the sentinel out of Design directives while retaining files", () => {
    expect(
      resolveAttachmentOnlyGenerationPrompt("Use the attached context.", [
        {
          type: "application/pdf",
          originalName: "brief.pdf",
          filename: "brief.pdf",
        },
      ]),
    ).toEqual({
      attachmentOnly: true,
      message: "Use the attached context.",
      directivePrompt: "",
    });
  });

  it("recognizes image extensions when MIME type is generic", () => {
    expect(
      resolveAttachmentOnlyGenerationPrompt("", [
        {
          type: "application/octet-stream",
          originalName: "reference.png",
          filename: "reference.png",
        },
      ]),
    ).toEqual({ attachmentOnly: false, message: "", directivePrompt: "" });
  });
});

describe("builderDesignEmbedSubmitData", () => {
  it("includes reference pixels in the host submit envelope", () => {
    const image = "data:IMAGE/JPG;charset=binary;base64,AQID";

    expect(
      builderDesignEmbedSubmitData("Match this screenshot", [image]),
    ).toEqual({
      message: "Match this screenshot",
      submit: true,
      images: [image],
      content: [
        { type: "text", text: "Match this screenshot" },
        { type: "image", data: "AQID", mimeType: "image/jpeg" },
      ],
      context: expect.stringContaining("1 visual reference image(s)"),
    });
  });

  it("keeps text-only host submissions free of image fields", () => {
    expect(builderDesignEmbedSubmitData("Build a calendar", [])).toEqual({
      message: "Build a calendar",
      submit: true,
    });
  });

  it("forwards extracted uploaded-file context to embed hosts", () => {
    expect(
      builderDesignEmbedSubmitData(
        "Use the attached context.",
        [],
        "Extracted text:\nBuild a pricing page",
      ),
    ).toEqual({
      message: "Use the attached context.",
      submit: true,
      context: "Extracted text:\nBuild a pricing page",
    });
  });
});

describe("designTemplateRefinementDirectives", () => {
  it("uses copy-first editing instructions without a positive fresh-generation directive", () => {
    const directives = designTemplateRefinementDirectives(
      "design-1",
      "template-1",
    );
    const text = directives.join("\n");

    expect(text).toContain("get-design-snapshot");
    expect(text).toContain("edit-design");
    expect(text).toContain("import-from-url");
    expect(text).toContain("do not call `generate-design`");
    expect(text).not.toContain("When calling `generate-design`");
    expect(text).toContain("smaller sequential batches");
    expect(text).not.toContain("exactly once before editing");
    expect(text).not.toContain("Use the `generate-design");
  });
});

describe("structuralReferenceDirectives", () => {
  it("leaves the reference-or-edit call to the agent instead of asserting it", () => {
    const text = structuralReferenceDirectives("Pricing card").join("\n");

    expect(text).toContain("Pricing card");
    expect(text).toContain("modeled after, similar to, or based on");
    expect(text).toContain("read the real colors, spacing, typography");
    expect(text).toContain("literal values");
    expect(text).toContain("ignore this reference framing");
    expect(text).not.toMatch(/is a reference|tagged as a reference/i);
  });
});

describe("design task planning", () => {
  it("plans before new outputs and leaves question-only and template turns alone", () => {
    for (const directives of [
      designGenerationDirectives("design-1"),
      designVariantGenerationDirectives("design-1"),
      designIntakeQuestionDirectives("design-1", 1),
    ]) {
      const plan = directives.findIndex((line) =>
        line.includes("start-design-task"),
      );
      const write = directives.findIndex((line) =>
        line.includes("--designId="),
      );
      expect(plan).toBeGreaterThanOrEqual(0);
      expect(plan).toBeLessThan(write);
    }
    for (const directives of [
      designIntakeQuestionDirectives("design-1"),
      designTemplateRefinementDirectives("design-1", "template-1"),
    ]) {
      expect(directives.join("\n")).not.toContain("start-design-task");
    }
  });
});

describe("designIntakeQuestionDirectives", () => {
  it("treats a fixed artwork request as having answered form factor", () => {
    const text = designIntakeQuestionDirectives(
      "design-1",
      0,
      "Create a LinkedIn ad",
    ).join("\n");
    expect(text).toContain("form factor is answered");
    expect(text).not.toContain(
      "covering what's genuinely still open: form factor",
    );
  });

  it("uses an attached screenshot as the complete generation brief", () => {
    const intake = designIntakeQuestionDirectives("design-1", 1).join("\n");
    const generation = designGenerationDirectives("design-1", 1).join("\n");

    expect(intake).toBe(generation);
    expect(generation).toContain("Inspect the actual image pixels");
    expect(generation).toContain("ask the user to attach it again");
    expect(generation).not.toContain("If the user asked to explore variations");
  });
});

describe("DESIGN_MUTATION_REQUIRED_DIRECTIVE", () => {
  it("rides on directives that must persist, and never on the intake turn", () => {
    for (const directives of [
      designGenerationDirectives("design-1"),
      designVariantGenerationDirectives("design-1"),
      designTemplateRefinementDirectives("design-1", "template-1"),
    ]) {
      expect(directives).toContain(DESIGN_MUTATION_REQUIRED_DIRECTIVE);
    }
    expect(designIntakeQuestionDirectives("design-1")).not.toContain(
      DESIGN_MUTATION_REQUIRED_DIRECTIVE,
    );
  });
});

describe("designCanvasIntentDirectives", () => {
  it("keeps multiple exact-size outputs fixed during client intake", () => {
    expect(
      designCanvasIntentDirectives(
        "Create a 1080x1080 poster and a 1200x628 banner",
      ),
    ).toEqual([
      "The user requested separate exact-size outputs. Generate each output as its own fixed canvas, using its exact dimensions from the request and passing `fixedCanvas: true`; do not combine them into responsive breakpoints or add mobile variants.",
      "After generating each output, run `take-design-screenshot` once at that output's exact dimensions.",
    ]);
  });

  it("uses one exact-size screenshot for fixed artwork without requested variants", () => {
    const text = designGenerationDirectives(
      "design-1",
      0,
      "Create a LinkedIn ad",
    ).join("\n");
    expect(text).toContain("LinkedIn Single Image Ad, 1200×627px");
    expect(text).toContain("fixedCanvas: true");
    expect(text).toContain("widths: [1200] and heights: [627]");
    expect(text).not.toContain("After responsive app generation");
  });

  it("keeps exact-size artwork device-free even when the prompt names variants", () => {
    const text = designGenerationDirectives(
      "design-1",
      0,
      "Create a LinkedIn ad with desktop and mobile versions",
    ).join("\n");
    expect(text).toContain("Pass `fixedCanvas: true` to `generate-design`");
    expect(text).toContain("even if the prompt mentions device versions");
  });

  it("uses only prompt-named variants for a weak fixed-artwork inference", () => {
    const text = designGenerationDirectives(
      "design-1",
      0,
      "Create a promo banner with desktop and mobile versions",
    ).join("\n");
    expect(text).toContain('Pass `devices: ["desktop", "mobile"]`');
    expect(text).toContain("user explicitly requested desktop and mobile");
    expect(text).not.toContain("model-suggested");
  });

  it.each([
    [
      "a responsive prompt",
      "Create a simple birthday invitation card",
      "Responsive behavior is required",
    ],
    ["a fixed-artwork prompt", "Create a LinkedIn ad", "Fixed canvas:"],
    [
      "separate exact-size outputs",
      "Create a 1080x1080 poster and a 1200x628 banner",
      "separate exact-size outputs",
    ],
  ])(
    "snapshots each generated screen before screenshot-driven repairs for %s",
    (_label, prompt, canvasMarker) => {
      const directives = designGenerationDirectives("design-1", 0, prompt);
      const text = directives.join("\n");
      expect(text).toContain(
        "pass each `savedFiles[].id` it returns as `fileId` to `get-design-snapshot`",
      );
      expect(directives).toContain(
        GENERATED_SCREEN_SNAPSHOT_BEFORE_REPAIR_DIRECTIVE,
      );
      const directive = text.indexOf(
        GENERATED_SCREEN_SNAPSHOT_BEFORE_REPAIR_DIRECTIVE,
      );
      const screenshot = text.indexOf("take-design-screenshot");

      expect(text).toContain(canvasMarker);
      expect(directive).toBeGreaterThan(-1);
      expect(screenshot).toBeGreaterThan(-1);
      expect(directive).toBeLessThan(screenshot);
      expect(text).toContain("searches from the saved snapshot");
    },
  );

  it("leaves variant exploration on its wait-for-pick snapshot flow", () => {
    const text = designGenerationDirectives(
      "design-1",
      0,
      "Explore 3 directions for a LinkedIn ad",
    ).join("\n");

    expect(text).toContain("Call `get-design-snapshot` exactly once");
    expect(text).not.toContain(
      GENERATED_SCREEN_SNAPSHOT_BEFORE_REPAIR_DIRECTIVE,
    );
    expect(text).not.toContain("savedFiles[].id");
    expect(
      designVariantGenerationDirectives("design-1").join("\n"),
    ).not.toContain("savedFiles[].id");
  });

  it("keeps responsive screenshots for app UI even when it mentions advertising", () => {
    const text = designGenerationDirectives(
      "design-1",
      0,
      "Build a Google Ads dashboard",
    ).join("\n");
    expect(text).toContain(
      "Responsive behavior is required for app and website UI",
    );
    expect(text).toContain(
      "take-design-screenshot` at desktop and mobile viewports",
    );
    expect(text).not.toContain("Fixed canvas:");
  });
});

describe("Experiment request length", () => {
  it.each([
    "Create a station board",
    "Create 3 different options for a station board",
  ])("adds exactly 1692 characters to %s", (prompt) => {
    const build = (experiment: boolean) =>
      designGenerationDirectives("design-1", 0, prompt, { experiment }).join(
        "\n",
      );
    expect(build(true).length - build(false).length).toBe(1692);
  });
});

describe("variant content directives", () => {
  it("allows one fresh kept-screen snapshot only after an explicit no-write rejection", () => {
    expect(AFTER_VARIANT_PICK).toContain(
      "Delete each unchosen variant screen at most once",
    );
    expect(AFTER_VARIANT_PICK).toContain(
      "Call `get-design-snapshot` exactly once",
    );
    expect(AFTER_VARIANT_PICK).toContain(
      "Only if edit-design explicitly rejects the first batch and confirms no edits were saved",
    );
    expect(AFTER_VARIANT_PICK).toContain(
      "retry the entire rejected batch once with unique context",
    );
    expect(AFTER_VARIANT_PICK).toContain(
      "Stop after the first successful edit-design save",
    );
  });

  const OMIT = "omit large content HTML";
  const COMPLETE = "Give every variant complete self-contained HTML `content`";

  it("asks for automatic styling when planning variants with real content", () => {
    const text = designVariantGenerationDirectives(
      "design-1",
      "Explore 3 directions for a habit tracker app",
      { experiment: true },
    ).join("\n");
    expect(text).toContain("visualIntent");
    expect(text).toContain("Experiment is on");
    expect(text).toContain(COMPLETE);
    expect(text).not.toContain(OMIT);
  });

  it.each([
    ["a fixed-canvas brief", "Explore 3 directions for a LinkedIn ad"],
    ["an exact-size brief", "Show 3 options for a 300x250 ad"],
  ])("requires complete variant HTML for %s", (_label, prompt) => {
    for (const text of [
      designVariantGenerationDirectives("design-1", prompt),
      designGenerationDirectives("design-1", 0, prompt),
    ].map((directives) => directives.join("\n"))) {
      expect(text).toContain(COMPLETE);
      expect(text).not.toContain(OMIT);
    }
  });

  it("prioritizes supplied layouts over creative preferences without losing requested alternatives", () => {
    const text = designGenerationDirectives(
      "design-1",
      1,
      "Explore 3 directions for this app",
      { experiment: true },
    ).join("\n");
    expect(text).toContain("task `reference`");
    expect(text).not.toContain("Experiment is on");
    expect(text).toContain("present-design-variants --designId=");
    expect(text).toContain("Inspect the actual image pixels");
  });

  it("requires complete variant HTML when reference images are attached", () => {
    expect(
      variantContentDirective("Explore 3 directions for a todo app", 1),
    ).toContain(COMPLETE);
  });

  it("keeps full HTML requirements in fixed-canvas and reference-image generation prompts", () => {
    for (const directives of [
      designGenerationDirectives(
        "design-1",
        0,
        "Explore 3 directions for a LinkedIn ad",
      ),
      designGenerationDirectives(
        "design-1",
        1,
        "Explore 3 directions for a todo app",
      ),
    ]) {
      const text = directives.join("\n");
      expect(text).toContain(COMPLETE);
      expect(text).not.toContain(OMIT);
    }
  });
});

describe("the intake and generation turns against the response guard", () => {
  const guardContext = (requestText: string) =>
    ({
      messages: [
        { role: "user", content: [{ type: "text", text: requestText }] },
      ],
      requestText,
      assistantContent: [],
      text: "What would you like to design?",
      toolCalls: [],
      toolResults: [],
      retryCount: 0,
      executionMode: "act",
    }) as Parameters<typeof designFinalResponseGuard>[0];

  it("lets the intake turn answer a greeting, and holds the generation turn to a save", async () => {
    const intake = appendAgentChatContextToMessage(
      "hi",
      designIntakeQuestionDirectives("design-1").join("\n"),
    );
    const generation = appendAgentChatContextToMessage(
      "hi",
      designGenerationDirectives("design-1").join("\n"),
    );

    expect(await designFinalResponseGuard(guardContext(intake))).toBeNull();
    expect(
      await designFinalResponseGuard(guardContext(generation)),
    ).not.toBeNull();
  });
});
