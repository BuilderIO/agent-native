import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import {
  bodyHoldsChanges,
  mergeBlocksFieldEdits,
  mergeDocumentBodyIntents,
  verifyPriorSameWriterCandidate,
  type PriorDocumentBodyIntent,
} from "./document-intent-merge.js";

const base = "Paragraph one\nParagraph two\nParagraph three";
const browser = "Browser edit\nParagraph two\nParagraph three";
const agent = "Agent edit\nParagraph two\nParagraph three";

describe("document body intent merge", () => {
  it.each([
    ["abc", "aXc", "aYbc", "aYXc"],
    ["abc", "aXc", "abYc", "aXYc"],
  ])(
    "keeps an insertion at a replacement boundary in either order (%s)",
    (paragraphBase, replacement, insertion, expected) => {
      const replacementIntent = {
        writerId: "browser:a",
        operationId: "a:1",
        authoredBaseRevision: 2,
      };
      const insertionIntent = {
        writerId: "mcp:z",
        operationId: "z:1",
        authoredBaseRevision: 2,
      };
      for (const [
        incoming,
        prior,
        authoredCandidateContent,
        currentContent,
      ] of [
        [replacementIntent, insertionIntent, replacement, insertion],
        [insertionIntent, replacementIntent, insertion, replacement],
      ] as const) {
        expect(
          mergeDocumentBodyIntents({
            authoredBaseContent: paragraphBase,
            authoredCandidateContent,
            currentContent,
            currentRevision: 3,
            incoming,
            priorIntents: [
              {
                ...prior,
                committedRevision: 3,
                affectedBlockIndexes: [0],
                canonicalChanged: true,
              },
            ],
          }),
        ).toMatchObject({
          status: "resolved",
          content: expected,
          displaced: false,
        });
      }
    },
  );

  it("still treats an insertion inside replaced text as overlapping", () => {
    expect(
      mergeDocumentBodyIntents({
        authoredBaseContent: "abcd",
        authoredCandidateContent: "abYcd",
        currentContent: "aXd",
        currentRevision: 3,
        incoming: {
          writerId: "browser:a",
          operationId: "a:1",
          authoredBaseRevision: 2,
        },
        priorIntents: [
          {
            writerId: "mcp:z",
            operationId: "z:1",
            authoredBaseRevision: 2,
            committedRevision: 3,
            affectedBlockIndexes: [0],
            canonicalChanged: true,
          },
        ],
      }),
    ).toMatchObject({ content: "aXd", displaced: true });
  });

  it("still orders competing insertions at the same position", () => {
    expect(
      mergeDocumentBodyIntents({
        authoredBaseContent: "abc",
        authoredCandidateContent: "aYbc",
        currentContent: "aZbc",
        currentRevision: 3,
        incoming: {
          writerId: "browser:a",
          operationId: "a:1",
          authoredBaseRevision: 2,
        },
        priorIntents: [
          {
            writerId: "mcp:z",
            operationId: "z:1",
            authoredBaseRevision: 2,
            committedRevision: 3,
            affectedBlockIndexes: [0],
            canonicalChanged: true,
          },
        ],
      }),
    ).toMatchObject({ content: "aZbc", displaced: true });
  });

  it.each([
    ["holds the start of", "Alpha.", "Alpha. ", "Alpha. tab one"],
    ["finished", "Alpha.", "Alpha. tab one", "Alpha. "],
  ])(
    "keeps a peer's whole insertion when the incoming body %s it",
    (_case, paragraphBase, authoredCandidateContent, currentContent) => {
      for (const incomingWriter of ["browser:a", "browser:z"]) {
        expect(
          mergeDocumentBodyIntents({
            authoredBaseContent: `${paragraphBase}\nCharlie`,
            authoredCandidateContent: `${authoredCandidateContent}\nCharlie two`,
            currentContent: `${currentContent}\nCharlie`,
            currentRevision: 3,
            incoming: {
              writerId: incomingWriter,
              operationId: `${incomingWriter}:1`,
              authoredBaseRevision: 2,
            },
            priorIntents: [
              {
                writerId: "browser:m",
                operationId: "m:1",
                authoredBaseRevision: 2,
                committedRevision: 3,
                affectedBlockIndexes: [0],
                canonicalChanged: true,
              },
            ],
          }),
        ).toMatchObject({
          status: "resolved",
          content: "Alpha. tab one\nCharlie two",
          displaced: false,
        });
      }
    },
  );

  it("merges a block that several of a peer's saves touched", () => {
    const peerSave = (generation: number, committedRevision: number) => ({
      writerId: "browser:a",
      operationId: `a:${generation}`,
      generation,
      authoredBaseRevision: 1,
      committedRevision,
      affectedBlockIndexes: [0],
      canonicalChanged: true,
    });
    expect(
      mergeDocumentBodyIntents({
        authoredBaseContent: "Alpha. one\nCharlie. two",
        // Tab B's copy of tab A's typing arrived mid-word.
        authoredCandidateContent: "Alpha. one thr\nCharlie. two four",
        currentContent: "Alpha. one three five\nCharlie. two",
        currentRevision: 4,
        incoming: {
          writerId: "browser:b",
          operationId: "b:30",
          generation: 30,
          authoredBaseRevision: 2,
        },
        priorIntents: [peerSave(20, 3), peerSave(30, 4)],
      }),
    ).toMatchObject({
      status: "resolved",
      content: "Alpha. one three five\nCharlie. two four",
      displaced: false,
    });
  });

  it("lets a writer's later save replace the blocks its own earlier saves wrote", () => {
    const ownSave = (generation: number, committedRevision: number) => ({
      writerId: "browser:a",
      operationId: `a:${generation}`,
      generation,
      authoredBaseRevision: 0,
      committedRevision,
      affectedBlockIndexes: [0],
      canonicalChanged: true,
    });
    expect(
      mergeDocumentBodyIntents({
        authoredBaseContent: "Alpha.\nCharlie.",
        authoredCandidateContent: "Alpha. one three five\nCharlie.",
        currentContent: "Alpha. one three\nCharlie. two",
        currentRevision: 3,
        incoming: {
          writerId: "browser:a",
          operationId: "a:30",
          generation: 30,
          authoredBaseRevision: 0,
        },
        priorIntents: [
          ownSave(10, 1),
          {
            writerId: "browser:b",
            operationId: "b:10",
            generation: 10,
            authoredBaseRevision: 0,
            committedRevision: 2,
            affectedBlockIndexes: [1],
            canonicalChanged: true,
          },
          ownSave(20, 3),
        ],
      }),
    ).toMatchObject({
      status: "resolved",
      content: "Alpha. one three five\nCharlie. two",
      displaced: false,
    });
  });

  it("keeps an acknowledged same-writer insertion when a later stale snapshot appends text", () => {
    expect(
      mergeDocumentBodyIntents({
        authoredBaseContent: "Alpha paragraph A-first\nCharlie paragraph",
        authoredCandidateContent:
          "Alpha paragraph A-first A-third\nCharlie paragraph B-first B-second",
        currentContent:
          "Alpha paragraph A-first A-second\nCharlie paragraph B-first B-second",
        currentRevision: 4,
        incoming: {
          writerId: "browser:a",
          operationId: "a:30",
          generation: 30,
          authoredBaseRevision: 1,
        },
        priorIntents: [
          {
            writerId: "browser:b",
            operationId: "b:10",
            generation: 10,
            authoredBaseRevision: 0,
            committedRevision: 2,
            affectedBlockIndexes: [1],
            canonicalChanged: true,
          },
          {
            writerId: "browser:a",
            operationId: "a:20",
            generation: 20,
            authoredBaseRevision: 1,
            committedRevision: 3,
            affectedBlockIndexes: [0],
            canonicalChanged: true,
          },
          {
            writerId: "browser:b",
            operationId: "b:20",
            generation: 20,
            authoredBaseRevision: 2,
            committedRevision: 4,
            affectedBlockIndexes: [1],
            canonicalChanged: true,
          },
        ],
      }),
    ).toMatchObject({
      status: "resolved",
      content:
        "Alpha paragraph A-first A-second A-third\nCharlie paragraph B-first B-second",
      displaced: false,
    });
  });

  it.each([
    ["Original passage", "Browser passage"],
    ["Base passage", "Browser passage"],
  ])(
    "treats competing word replacements as one overlap (%s)",
    (baseWord, browserWord) => {
      expect(
        mergeDocumentBodyIntents({
          authoredBaseContent: baseWord,
          authoredCandidateContent: browserWord,
          currentContent: "Agent passage",
          currentRevision: 3,
          incoming: {
            writerId: "browser:a",
            operationId: "a:1",
            authoredBaseRevision: 2,
          },
          priorIntents: [
            {
              writerId: "mcp:z",
              operationId: "z:1",
              authoredBaseRevision: 2,
              committedRevision: 3,
              affectedBlockIndexes: [0],
              canonicalChanged: true,
            },
          ],
        }),
      ).toMatchObject({ content: "Agent passage", displaced: true });
    },
  );

  it("keeps independent edits inside one plain paragraph in both delivery orders", () => {
    const paragraphBase = "Alpha beta gamma";
    const browserParagraph = "Alpha browser beta gamma";
    const agentParagraph = "Alpha beta agent gamma";
    const browserIntent = {
      writerId: "browser:a",
      operationId: "a:1",
      authoredBaseRevision: 2,
    };
    const agentIntent = {
      writerId: "mcp:z",
      operationId: "z:1",
      authoredBaseRevision: 2,
    };
    for (const [incoming, prior, authoredCandidateContent, currentContent] of [
      [browserIntent, agentIntent, browserParagraph, agentParagraph],
      [agentIntent, browserIntent, agentParagraph, browserParagraph],
    ] as const) {
      expect(
        mergeDocumentBodyIntents({
          authoredBaseContent: paragraphBase,
          authoredCandidateContent,
          currentContent,
          currentRevision: 3,
          incoming,
          priorIntents: [
            {
              ...prior,
              committedRevision: 3,
              affectedBlockIndexes: [0],
              canonicalChanged: true,
            },
          ],
        }),
      ).toMatchObject({
        status: "resolved",
        content: "Alpha browser beta agent gamma",
        displaced: false,
      });
    }
  });

  it("converges to one concurrent winner in opposite delivery orders", () => {
    const browserIntent = {
      writerId: "browser:a",
      operationId: "a:1",
      generation: 1,
      authoredBaseRevision: 2,
    };
    const agentIntent = {
      writerId: "mcp:z",
      operationId: "z:1",
      authoredBaseRevision: 2,
    };
    const afterBrowser = mergeDocumentBodyIntents({
      authoredBaseContent: base,
      authoredCandidateContent: agent,
      currentContent: browser,
      currentRevision: 3,
      incoming: agentIntent,
      priorIntents: [
        {
          ...browserIntent,
          committedRevision: 3,
          affectedBlockIndexes: [0],
          canonicalChanged: true,
        },
      ],
    });
    const afterAgent = mergeDocumentBodyIntents({
      authoredBaseContent: base,
      authoredCandidateContent: browser,
      currentContent: agent,
      currentRevision: 3,
      incoming: browserIntent,
      priorIntents: [
        {
          ...agentIntent,
          committedRevision: 3,
          affectedBlockIndexes: [0],
          canonicalChanged: true,
        },
      ],
    });
    expect(afterBrowser).toMatchObject({ content: agent, displaced: false });
    expect(afterAgent).toMatchObject({ content: agent, displaced: true });
  });

  it("retains independent edits when an overlap loses", () => {
    const result = mergeDocumentBodyIntents({
      authoredBaseContent: base,
      authoredCandidateContent: "Browser edit\nParagraph two\nIndependent edit",
      currentContent: agent,
      currentRevision: 3,
      incoming: {
        writerId: "browser:a",
        operationId: "a:1",
        authoredBaseRevision: 2,
      },
      priorIntents: [
        {
          writerId: "mcp:z",
          operationId: "z:1",
          authoredBaseRevision: 2,
          committedRevision: 3,
          affectedBlockIndexes: [0],
          canonicalChanged: true,
        },
      ],
    });
    expect(result).toMatchObject({
      status: "resolved",
      content: agent.replace("Paragraph three", "Independent edit"),
      displaced: true,
      changedBlockIndexes: [2],
    });
  });

  describe("a body that already holds the other body's changes", () => {
    const merge = (args: {
      base: string;
      candidate: string;
      current: string;
    }) =>
      mergeDocumentBodyIntents({
        authoredBaseContent: args.base,
        authoredCandidateContent: args.candidate,
        currentContent: args.current,
        currentRevision: 21,
        incoming: {
          writerId: "browser:a",
          operationId: "a:40",
          generation: 40,
          authoredBaseRevision: 20,
        },
        priorIntents: [],
      });

    it.each([
      [
        "a peer's edit to a line",
        "Seed one\nSeed two\nLine one",
        "Seed one\nSeed two peer\nLine one",
        "Seed one\nSeed two peer\nLine one\nLine two\nLine three",
      ],
      [
        "a peer's new line",
        "Seed one\nSeed two\nLine one",
        "Seed one\nPeer line\nSeed two\nLine one",
        "Seed one\nPeer line\nSeed two\nLine one\nLine two",
      ],
      [
        "a partly typed line the other tab saved first",
        "Seed one\n<empty-block/>",
        "Seed one\nTab one li",
        "Seed one\nTab one line seven.\n<empty-block/>",
      ],
      [
        "an empty line the other tab saved before this tab typed into it",
        "Seed one\nLine one.",
        "Seed one\nLine one.\n<empty-block/>",
        "Seed one\nLine one.\nLine two",
      ],
      [
        "text it typed into the middle of",
        "Seed one\nLine one",
        "Seed one peer line\nLine one",
        "Seed one peer new line\nLine one\nLine two",
      ],
      [
        "a line ending in the same character as its new line",
        "Seed one\nLine seven.\n<empty-block/>",
        "Seed one\nLine seven.\nLine eight.",
        "Seed one\nLine seven.\nLine eight.\nLine nine.",
      ],
    ])(
      "writes a candidate that holds %s",
      (_case, base, current, candidate) => {
        expect(merge({ base, current, candidate })).toMatchObject({
          status: "resolved",
          content: candidate,
          displaced: false,
        });
      },
    );

    it("writes a same-shape candidate that types on after the current body", () => {
      expect(
        merge({
          base: "Seed one\nAlpha",
          current: "Seed one\nAlpha be",
          candidate: "Seed one\nAlpha beta",
        }),
      ).toEqual({
        status: "resolved",
        content: "Seed one\nAlpha beta",
        changedBlockIndexes: [1],
        displaced: false,
      });
    });

    it("keeps the current body when it holds an older queued candidate", () => {
      const current = "Seed one\nTab one line seven.\n<empty-block/>";
      expect(
        merge({
          base: "Seed one\n<empty-block/>",
          current,
          candidate: "Seed one\nTab one li",
        }),
      ).toEqual({
        status: "resolved",
        content: current,
        changedBlockIndexes: [],
        displaced: false,
      });
    });

    it.each([
      [
        "lacks a change that never reached the editor",
        "Seed one\nSeed two\nLine one",
        "Seed one agent\nSeed two\nLine one",
        "Seed one\nSeed two\nLine one\nLine two",
      ],
      [
        "keeps a line the current body removed",
        "Seed one\nSeed two\nLine one",
        "Seed one\nSeed two",
        "Seed one\nSeed two\nLine one\nLine two",
      ],
      [
        "reverses a move",
        "Seed one\nSeed two\nLine one",
        "Seed two\nSeed one\nLine one",
        "Seed one\nSeed two\nLine one\nLine two",
      ],
      [
        "rewrites text the current body added",
        "Seed one\nSeed two\nLine one",
        "Seed one peer\nSeed two\nLine one",
        "Seed one pear\nSeed two\nLine one\nLine two",
      ],
      [
        "has its own copy of a line elsewhere",
        "Seed one\nLine one",
        "Seed one\nPeer line\nLine one",
        "Seed one\nLine one\nPeer line\nLine two",
      ],
      [
        "drops a repeat the current body added",
        "Seed one\nLine one",
        "Seed one\nSeed one\nLine one",
        "Seed one\nLine one\nLine two",
      ],
      [
        "lacks literal empty-block text the current body added to code",
        "```\nconst a = '';\n```\nLine one",
        "```\nconst a = '<empty-block/>';\n```\nLine one",
        "```\nconst a = '';\n```\nLine one\nLine two",
      ],
    ])("preserves a candidate that %s", (_case, base, current, candidate) => {
      expect(merge({ base, current, candidate })).toEqual({
        status: "preservation-required",
        reason: "structure",
      });
    });

    it("does not guess which repeated word each body changed", () => {
      // The current body inserted "foo " and the candidate replaced "bar"
      // with "foo". Either body alone reads as holding the other's change.
      expect(
        merge({
          base: "foo bar",
          current: "foo foo bar",
          candidate: "foo foo",
        }),
      ).toMatchObject({ status: "preservation-required" });
    });
  });

  it("preserves uncertain duplicate block identity", () => {
    expect(
      mergeDocumentBodyIntents({
        authoredBaseContent: "same\nsame",
        authoredCandidateContent: "mine\nsame",
        currentContent: "theirs\nsame",
        currentRevision: 2,
        incoming: {
          writerId: "browser:a",
          operationId: "a:1",
          authoredBaseRevision: 1,
        },
        priorIntents: [
          {
            writerId: "mcp:z",
            operationId: "z:1",
            authoredBaseRevision: 1,
            committedRevision: 2,
            affectedBlockIndexes: [0],
            canonicalChanged: true,
          },
        ],
      }),
    ).toEqual({ status: "preservation-required", reason: "structure" });
  });

  it("merges two writers' edits across every block of a page over 500,000 characters", () => {
    const blocks = Array.from(
      { length: 11_000 },
      (_, index) => `Paragraph ${index} ${"x".repeat(50)}`,
    );
    const edited = (parity: number | null, mark: string) =>
      blocks
        .map((block, index) =>
          parity !== null && index % 2 === parity ? `${mark} ${block}` : block,
        )
        .join("\n");
    const expected = blocks
      .map((block, index) =>
        index % 2 === 0 ? `Browser ${block}` : `Agent ${block}`,
      )
      .join("\n");
    expect(edited(null, "").length).toBeGreaterThan(500_000);

    expect(
      mergeDocumentBodyIntents({
        authoredBaseContent: edited(null, ""),
        authoredCandidateContent: edited(0, "Browser"),
        currentContent: edited(1, "Agent"),
        currentRevision: 2,
        incoming: {
          writerId: "browser:a",
          operationId: "a:1",
          authoredBaseRevision: 1,
        },
        priorIntents: [
          {
            writerId: "mcp:z",
            operationId: "z:1",
            authoredBaseRevision: 1,
            committedRevision: 2,
            affectedBlockIndexes: blocks.flatMap((_, index) =>
              index % 2 === 1 ? [index] : [],
            ),
            canonicalChanged: true,
          },
        ],
      }),
    ).toMatchObject({ status: "resolved", content: expected });
  }, 30_000);

  it("merges a save authored on the blank-line body an agent stored", () => {
    expect(
      mergeDocumentBodyIntents({
        authoredBaseContent: "Alpha.\n\nBravo.\n\nCharlie.",
        authoredCandidateContent: "Alpha.\nBravo.\nCharlie. two",
        currentContent: "Alpha. one\nBravo.\nCharlie.",
        currentRevision: 2,
        incoming: {
          writerId: "browser:b",
          operationId: "b:1",
          authoredBaseRevision: 1,
        },
        priorIntents: [
          {
            writerId: "browser:a",
            operationId: "a:1",
            authoredBaseRevision: 1,
            committedRevision: 2,
            affectedBlockIndexes: [0],
            canonicalChanged: true,
          },
        ],
      }),
    ).toMatchObject({
      status: "resolved",
      content: "Alpha. one\nBravo.\nCharlie. two",
      displaced: false,
    });
  });

  it("still preserves a save onto a body that does not serialize as stored", () => {
    expect(
      mergeDocumentBodyIntents({
        authoredBaseContent: "Alpha.\n\nBravo.\n\nCharlie.",
        authoredCandidateContent: "Alpha.\nBravo.\nCharlie. two",
        currentContent: "Alpha. one\n\nBravo.\n\nCharlie.",
        currentRevision: 2,
        incoming: {
          writerId: "browser:b",
          operationId: "b:1",
          authoredBaseRevision: 1,
        },
        priorIntents: [
          {
            writerId: "mcp:z",
            operationId: "z:1",
            authoredBaseRevision: 1,
            committedRevision: 2,
            affectedBlockIndexes: [0],
            canonicalChanged: true,
          },
        ],
      }),
    ).toEqual({ status: "preservation-required", reason: "structure" });
  });

  it("keeps a blank-line body that already holds the editor's save", () => {
    // An accepted suggestion rewrote the agent's page on the server while the
    // editor saved the same accepted text in its one-block-per-line form.
    expect(
      mergeDocumentBodyIntents({
        authoredBaseContent: "Alpha.\n\nBravo.\n\nCharlie.",
        authoredCandidateContent: "Alpha.\nBravo. accepted\nCharlie. accepted",
        currentContent: "Alpha.\n\nBravo. accepted\n\nCharlie. accepted",
        currentRevision: 3,
        incoming: {
          writerId: "browser:b",
          operationId: "b:1",
          authoredBaseRevision: 1,
        },
        priorIntents: [],
      }),
    ).toEqual({
      status: "resolved",
      content: "Alpha.\n\nBravo. accepted\n\nCharlie. accepted",
      changedBlockIndexes: [],
      displaced: false,
    });
  });

  it("compares a held body against the blank-line body an agent stored", () => {
    expect(
      bodyHoldsChanges(
        "Alpha.\n\nBravo.",
        "Alpha. peer\nBravo. mine more",
        "Alpha. peer\nBravo. mine",
      ),
    ).toBe(true);
  });

  it("compares a held body against a saved body stored as blank-line Markdown", () => {
    const base = "Alpha.\n\nBravo.";
    const accepted = "Alpha.\n\nBravo. accepted";

    expect(bodyHoldsChanges(base, "Alpha.\nBravo. accepted", accepted)).toBe(
      true,
    );
    expect(bodyHoldsChanges(base, "Alpha.\nBravo.", accepted)).toBe(false);
  });

  it.each([
    [
      "the server's answer merged another writer's edit into the save",
      "Typed. Alpha paragraph.\nBravo paragraph.\nCharlie paragraph, revised.",
      true,
    ],
    [
      "the editor typed on after the words the save sent",
      "Typed. More. Alpha paragraph.\nBravo paragraph.\nCharlie paragraph.",
      true,
    ],
    [
      "the editor typed before the words the save sent",
      "More. Typed. Alpha paragraph.\nBravo paragraph.\nCharlie paragraph.",
      false,
    ],
    [
      "the server's answer dropped the words the save sent",
      "Alpha paragraph.\nBravo paragraph.\nCharlie paragraph, revised.",
      false,
    ],
    [
      "the editor never held the words the save sent",
      "Alpha paragraph.\nNow. Bravo paragraph.\nCharlie paragraph.",
      false,
    ],
  ])("tells whether a body holds a save's words when %s", (_, holder, held) => {
    expect(
      bodyHoldsChanges(
        "Alpha paragraph.\n\nBravo paragraph.\n\nCharlie paragraph.",
        holder,
        "Typed. Alpha paragraph.\nBravo paragraph.\nCharlie paragraph.",
      ),
    ).toBe(held);
  });
});

describe("Blocks field edit merge", () => {
  it.each([
    [
      "edits to different paragraphs",
      "One\nTwo\nThree",
      "One\nTwo\nThree and more",
      "One edited\nTwo\nThree",
      "One edited\nTwo\nThree and more",
    ],
    [
      "edits to different words of one paragraph",
      "The cat sat on the mat",
      "The cat sat on the red mat",
      "The black cat sat on the mat",
      "The black cat sat on the red mat",
    ],
    [
      "text both added at the same spot, theirs first",
      "One\nTwo",
      "One\nTwo\nMy line",
      "One\nTwo\nAgent line",
      "One\nTwo\nAgent line\nMy line",
    ],
    [
      "typing at the end of a paragraph where theirs starts a new one",
      "Intro",
      "Intro more",
      "Intro\nNew paragraph",
      "Intro more\nNew paragraph",
    ],
    [
      "typing at the start of a paragraph where theirs adds one before it",
      "One\nTwo",
      "One\nHey Two",
      "One\nNew\nTwo",
      "One\nNew\nHey Two",
    ],
    [
      "typing that already holds the other save",
      "Draft",
      "Draft more and more",
      "Draft more",
      "Draft more and more",
    ],
    [
      "a save that already holds the typing",
      "Draft",
      "Draft more",
      "Draft more and more",
      "Draft more and more",
    ],
    [
      "a save stored as blank-line Markdown",
      "One\n\nTwo",
      "One edit\nTwo",
      "One\n\nTwo\n\nThree",
      "One edit\nTwo\nThree",
    ],
  ])("keeps both sides for %s", (_name, base, mine, theirs, expected) => {
    expect(mergeBlocksFieldEdits(base, mine, theirs)).toEqual({
      content: expected,
      moved: false,
    });
  });

  it("keeps their words in place and moves mine to the end when both change the same words", () => {
    expect(
      mergeBlocksFieldEdits(
        "Intro\nHello world\nOutro",
        "Intro\nHello friend\nOutro",
        "Intro\nHello there\nOutro",
      ),
    ).toEqual({
      content: "Intro\nHello there\nOutro\nHello friend",
      moved: true,
    });
  });

  it("still places my other changes when one of them overlaps", () => {
    expect(
      mergeBlocksFieldEdits(
        "Hello world\nSecond line",
        "Hello friend\nSecond line, longer",
        "Hello there\nSecond line",
      ),
    ).toEqual({
      content: "Hello there\nSecond line, longer\nHello friend",
      moved: true,
    });
  });

  it("moves my rewrite even when it copies another paragraph", () => {
    expect(
      mergeBlocksFieldEdits(
        "Chorus\nVerse one\nChorus",
        "Chorus\nChorus\nChorus",
        "Chorus\nVerse two\nChorus",
      ),
    ).toEqual({
      content: "Chorus\nVerse two\nChorus\nChorus",
      moved: true,
    });
  });

  it("keeps a repeated paragraph I added when theirs repeats one too", () => {
    expect(
      mergeBlocksFieldEdits(
        "Chorus\nVerse",
        "Chorus\nVerse\nChorus",
        "Verse\nChorus\nVerse",
      ),
    ).toEqual({
      content: "Verse\nChorus\nVerse\nChorus",
      moved: false,
    });
  });

  it("drops a deletion of words the other side rewrote, moving nothing", () => {
    expect(
      mergeBlocksFieldEdits("Keep this part", "Keep part", "Keep that part"),
    ).toEqual({ content: "Keep that part", moved: false });
  });

  it("keeps the full word when a toggle save is two versions behind after an agent edit and half-typed save", () => {
    const toggleBase = [
      "<details open>",
      "<summary>Plan</summary>",
      "\tAlpha paragraph edited from the first tab.",
      "\tBravo paragraph stays untouched.",
      "\tCharlie paragraph edited from the second tab.",
      "\tDelta paragraph stays untouched.",
      "</details>",
    ].join("\n");
    const afterHalfWord = [
      "<details open>",
      "<summary>Plan</summary>",
      "\tAlpha paragraph edited from the first tab. zqa9c3A1x zqa9c3A2x zqa9c3A4x zqa9c3A5x zqa9c3A6x zqa9c3A7x zqa9c3A8x zqa9c3A9x zqa9c3A10x zqa9c3A11x zqa9c3A12x zqa9c3A13x zqa9c3",
      "\tBravo paragraph stays untouched.",
      "\tCharlie paragraph edited from the second tab.",
      "\tDelta paragraph edited by the agent zqa9c3Agent3x.",
      "</details>",
    ].join("\n");
    const withFullWord = afterHalfWord.replace("zqa9c3\n", "zqa9c3A14x\n");

    expect(bodyHoldsChanges(toggleBase, withFullWord, afterHalfWord)).toBe(
      true,
    );
    const merged = mergeDocumentBodyIntents({
      authoredBaseContent: toggleBase,
      authoredCandidateContent: withFullWord,
      currentContent: afterHalfWord,
      currentRevision: 2,
      incoming: {
        writerId: "browser:user:sess1",
        operationId: "sess1:136",
        generation: 136,
        authoredBaseRevision: 0,
      },
      priorIntents: [
        {
          writerId: "mcp:agent",
          operationId: "mcp-1",
          authoredBaseRevision: 0,
          committedRevision: 1,
          affectedBlockIndexes: [0],
          canonicalChanged: true,
        },
        {
          writerId: "browser:user:sess1",
          operationId: "sess1:132",
          generation: 132,
          authoredBaseRevision: 1,
          committedRevision: 2,
          affectedBlockIndexes: [0],
          canonicalChanged: true,
        },
      ],
    });
    expect(merged).toMatchObject({
      status: "resolved",
      content: withFullWord,
      displaced: false,
    });
    expect(withFullWord.match(/zqa9c3A14x/g)).toHaveLength(1);
    expect(withFullWord.match(/zqa9c3Agent3x/g)).toHaveLength(1);
  });

  it("merges a save two versions old with a half-typed word and agent edit in the same or another paragraph without doubling words", () => {
    const sameParagraphBase = "Opening line before edit. Tail.";
    const sameParagraphHalf = "Opening line by agent. Tail. mark";
    const sameParagraphFull = "Opening line by agent. Tail. markerFull";
    const sameParagraph = mergeDocumentBodyIntents({
      authoredBaseContent: sameParagraphBase,
      authoredCandidateContent: sameParagraphFull,
      currentContent: sameParagraphHalf,
      currentRevision: 2,
      incoming: {
        writerId: "browser:user:s1",
        operationId: "s1:2",
        generation: 2,
        authoredBaseRevision: 0,
      },
      priorIntents: [
        {
          writerId: "mcp:agent",
          operationId: "mcp-1",
          authoredBaseRevision: 0,
          committedRevision: 1,
          affectedBlockIndexes: [0],
          canonicalChanged: true,
        },
        {
          writerId: "browser:user:s1",
          operationId: "s1:1",
          generation: 1,
          authoredBaseRevision: 1,
          committedRevision: 2,
          affectedBlockIndexes: [0],
          canonicalChanged: true,
        },
      ],
    });
    expect(sameParagraph).toMatchObject({
      status: "resolved",
      content: sameParagraphFull,
      displaced: false,
    });
    expect(
      sameParagraph.status === "resolved"
        ? sameParagraph.content.match(/markerFull/g)
        : [],
    ).toHaveLength(1);

    const otherParagraphBase = "First paragraph.\nSecond paragraph.";
    const otherParagraphHalf = "First paragraph. mark\nSecond by agent.";
    const otherParagraphFull = "First paragraph. markerFull\nSecond by agent.";
    const otherParagraph = mergeDocumentBodyIntents({
      authoredBaseContent: otherParagraphBase,
      authoredCandidateContent: otherParagraphFull,
      currentContent: otherParagraphHalf,
      currentRevision: 2,
      incoming: {
        writerId: "browser:user:s1",
        operationId: "s1:2",
        generation: 2,
        authoredBaseRevision: 0,
      },
      priorIntents: [
        {
          writerId: "mcp:agent",
          operationId: "mcp-1",
          authoredBaseRevision: 0,
          committedRevision: 1,
          affectedBlockIndexes: [1],
          canonicalChanged: true,
        },
        {
          writerId: "browser:user:s1",
          operationId: "s1:1",
          generation: 1,
          authoredBaseRevision: 1,
          committedRevision: 2,
          affectedBlockIndexes: [0],
          canonicalChanged: true,
        },
      ],
    });
    expect(otherParagraph).toMatchObject({
      status: "resolved",
      content: otherParagraphFull,
      displaced: false,
    });
    expect(
      otherParagraph.status === "resolved"
        ? otherParagraph.content.match(/markerFull/g)
        : [],
    ).toHaveLength(1);
  });

  it("uses verified prior same-writer text to avoid doubling across repeated stale saves, while supporting repeats and shortening", () => {
    const hash = (value: string) =>
      `sha256:${createHash("sha256").update(value).digest("hex")}`;
    const baseText = "Charlie alpha here";
    const priorIntents: PriorDocumentBodyIntent[] = [
      {
        writerId: "mcp:edit-document",
        operationId: "agent:1",
        authoredBaseRevision: 0,
        committedRevision: 1,
        affectedBlockIndexes: [0],
        canonicalChanged: true,
        candidateHash: hash("Charlie AG0k here"),
        displacedCheckpointId: null,
      },
    ];
    let current = "Charlie AG0k here";
    let currentRevision = 1;
    let lastAccepted: { content: string; generation: number } | null = null;

    const saves = [
      {
        gen: 1,
        candidate: "Charlie alpha here U0",
        expected: "Charlie AG0k here U0",
      },
      {
        gen: 2,
        candidate: "Charlie alpha here U0 U1x",
        expected: "Charlie AG0k here U0 U1x",
      },
      {
        gen: 3,
        candidate: "Charlie alpha here U0 U1xab",
        expected: "Charlie AG0k here U0 U1xab",
      },
      // Exact repeat save is a no-op
      {
        gen: 4,
        candidate: "Charlie alpha here U0 U1xab",
        expected: "Charlie AG0k here U0 U1xab",
      },
      // Deliberate double words stay intact
      {
        gen: 5,
        candidate: "Charlie alpha here U0 U1xab U1xab",
        expected: "Charlie AG0k here U0 U1xab U1xab",
      },
      // Shortening / deleting works cleanly
      {
        gen: 6,
        candidate: "Charlie alpha here U0",
        expected: "Charlie AG0k here U0",
      },
    ];

    for (const save of saves) {
      const incoming = {
        writerId: "browser:user@example.test:tab-1",
        operationId: `tab-1:${save.gen}`,
        generation: save.gen,
        authoredBaseRevision: 0,
      };
      const verifiedPrior = verifyPriorSameWriterCandidate({
        priorIntents,
        incoming,
        currentRevision,
        priorCandidateContent: lastAccepted?.content,
        priorCandidateHash: lastAccepted
          ? hash(lastAccepted.content)
          : undefined,
        priorEditGeneration: lastAccepted?.generation,
      });
      const merged = mergeDocumentBodyIntents({
        authoredBaseContent: baseText,
        authoredCandidateContent: save.candidate,
        currentContent: current,
        currentRevision,
        incoming,
        priorIntents: [...priorIntents],
        ...(verifiedPrior ? { priorSameWriterCandidate: verifiedPrior } : {}),
      });
      expect(merged).toMatchObject({
        status: "resolved",
        content: save.expected,
        displaced: false,
      });
      if (merged.status === "resolved") {
        const changed = merged.content !== current;
        if (changed) {
          current = merged.content;
          currentRevision += 1;
        }
        priorIntents.push({
          ...incoming,
          committedRevision: currentRevision,
          affectedBlockIndexes: merged.changedBlockIndexes,
          canonicalChanged: changed,
          candidateHash: hash(save.candidate),
          displacedCheckpointId: null,
        });
        lastAccepted = { content: save.candidate, generation: save.gen };
      }
    }
  });

  it("preserves single-tab edits, deliberate repeats, emoji, and Chinese without letter-guessing corruption", () => {
    const hash = (value: string) =>
      `sha256:${createHash("sha256").update(value).digest("hex")}`;
    const cases = [
      {
        base: "send the draft to Anna",
        saves: [
          "send the draft to Anna before",
          "send the draft to Anna before noon",
          "please send the draft to Anna before noon",
          "please send the draft to Anna before noon today",
        ],
      },
      {
        base: "table 5",
        saves: [
          "table 5 5 chairs",
          "table 5 5 chairs 🎉",
          "table 5 5 chairs 🎉🎊",
        ],
      },
      {
        base: "你好 世界",
        saves: ["你好 世界 草稿", "你好 世界 草稿 草稿", "你好 世界 草稿"],
      },
    ];

    for (const testCase of cases) {
      let current = testCase.base;
      let rev = 0;
      const intents: PriorDocumentBodyIntent[] = [];
      let lastAccepted: { content: string; generation: number } | null = null;
      testCase.saves.forEach((candidate, idx) => {
        const gen = idx + 1;
        const incoming = {
          writerId: "browser:user@example.test:tab-1",
          operationId: `tab-1:${gen}`,
          generation: gen,
          authoredBaseRevision: 0,
        };
        const verifiedPrior = verifyPriorSameWriterCandidate({
          priorIntents: intents,
          incoming,
          currentRevision: rev,
          priorCandidateContent: lastAccepted?.content,
          priorCandidateHash: lastAccepted
            ? hash(lastAccepted.content)
            : undefined,
          priorEditGeneration: lastAccepted?.generation,
        });
        const merged = mergeDocumentBodyIntents({
          authoredBaseContent: testCase.base,
          authoredCandidateContent: candidate,
          currentContent: current,
          currentRevision: rev,
          incoming,
          priorIntents: [...intents],
          ...(verifiedPrior ? { priorSameWriterCandidate: verifiedPrior } : {}),
        });
        expect(merged).toMatchObject({
          status: "resolved",
          content: candidate,
          displaced: false,
        });
        if (merged.status === "resolved") {
          const changed = merged.content !== current;
          if (changed) {
            current = merged.content;
            rev += 1;
          }
          intents.push({
            ...incoming,
            committedRevision: rev,
            affectedBlockIndexes: merged.changedBlockIndexes,
            canonicalChanged: changed,
            candidateHash: hash(candidate),
            displacedCheckpointId: null,
          });
          lastAccepted = { content: candidate, generation: gen };
        }
      });
    }
  });

  it("reports displaced when another writer modified or deleted what this tab typed before", () => {
    const hash = (value: string) =>
      `sha256:${createHash("sha256").update(value).digest("hex")}`;
    const baseText = "Charlie alpha here";
    const save1 = "Charlie alpha here T1WORD";
    for (const otherEdited of [
      "Charlie alpha here OTHERWORD",
      "Charlie alpha here",
    ]) {
      const intents: PriorDocumentBodyIntent[] = [
        {
          writerId: "browser:user@example.test:tab-1",
          operationId: "tab-1:1",
          generation: 1,
          authoredBaseRevision: 0,
          committedRevision: 1,
          affectedBlockIndexes: [0],
          canonicalChanged: true,
          candidateHash: hash(save1),
          displacedCheckpointId: null,
        },
        {
          writerId: "mcp:edit-document",
          operationId: "agent:1",
          authoredBaseRevision: 1,
          committedRevision: 2,
          affectedBlockIndexes: [0],
          canonicalChanged: true,
          candidateHash: hash(otherEdited),
          displacedCheckpointId: null,
        },
      ];
      const incoming = {
        writerId: "browser:user@example.test:tab-1",
        operationId: "tab-1:2",
        generation: 2,
        authoredBaseRevision: 0,
      };
      const verifiedPrior = verifyPriorSameWriterCandidate({
        priorIntents: intents,
        incoming,
        currentRevision: 2,
        priorCandidateContent: save1,
        priorCandidateHash: hash(save1),
        priorEditGeneration: 1,
      });
      expect(verifiedPrior).toBeDefined();
      expect(
        mergeDocumentBodyIntents({
          authoredBaseContent: baseText,
          authoredCandidateContent: "Charlie alpha here T1WORDext",
          currentContent: otherEdited,
          currentRevision: 2,
          incoming,
          priorIntents: intents,
          ...(verifiedPrior ? { priorSameWriterCandidate: verifiedPrior } : {}),
        }),
      ).toMatchObject({
        status: "resolved",
        content: otherEdited,
        displaced: true,
      });
    }
  });

  it("rejects unverified, displaced, agent, out-of-order, or gapped prior candidates", () => {
    const hash = (value: string) =>
      `sha256:${createHash("sha256").update(value).digest("hex")}`;
    const priorContent = "Charlie alpha here U0";
    const validIntent: PriorDocumentBodyIntent = {
      writerId: "browser:user@example.test:tab-1",
      operationId: "tab-1:2",
      generation: 2,
      authoredBaseRevision: 0,
      committedRevision: 2,
      affectedBlockIndexes: [0],
      canonicalChanged: true,
      candidateHash: hash(priorContent),
      displacedCheckpointId: null,
    };
    const baseIncoming = {
      writerId: "browser:user@example.test:tab-1",
      operationId: "tab-1:3",
      generation: 3,
      authoredBaseRevision: 0,
    };

    // Valid baseline succeeds
    expect(
      verifyPriorSameWriterCandidate({
        priorIntents: [validIntent],
        incoming: baseIncoming,
        currentRevision: 2,
        priorCandidateContent: priorContent,
        priorCandidateHash: hash(priorContent),
        priorEditGeneration: 2,
      }),
    ).toEqual({
      content: priorContent,
      generation: 2,
      committedRevision: 2,
    });

    // Displaced prior save is rejected
    expect(
      verifyPriorSameWriterCandidate({
        priorIntents: [{ ...validIntent, displacedCheckpointId: "cp-1" }],
        incoming: baseIncoming,
        currentRevision: 2,
        priorCandidateContent: priorContent,
        priorCandidateHash: hash(priorContent),
        priorEditGeneration: 2,
      }),
    ).toBeUndefined();

    // Hash mismatch is rejected
    expect(
      verifyPriorSameWriterCandidate({
        priorIntents: [validIntent],
        incoming: baseIncoming,
        currentRevision: 2,
        priorCandidateContent: priorContent,
        priorCandidateHash: hash("tampered"),
        priorEditGeneration: 2,
      }),
    ).toBeUndefined();

    // Two agent runs sharing `${scope}:edit-document` never chain
    const { generation: _agentGen, ...agentIntentBase } = validIntent;
    expect(
      verifyPriorSameWriterCandidate({
        priorIntents: [
          {
            ...agentIntentBase,
            writerId: "mcp:edit-document",
          },
        ],
        incoming: {
          writerId: "mcp:edit-document",
          operationId: "agent:3",
          authoredBaseRevision: 0,
        },
        currentRevision: 2,
        priorCandidateContent: priorContent,
        priorCandidateHash: hash(priorContent),
        priorEditGeneration: undefined,
      }),
    ).toBeUndefined();

    // Generation hole is rejected
    expect(
      verifyPriorSameWriterCandidate({
        priorIntents: [validIntent],
        incoming: baseIncoming,
        currentRevision: 2,
        priorCandidateContent: priorContent,
        priorCandidateHash: hash(priorContent),
        priorEditGeneration: 1,
      }),
    ).toBeUndefined();

    // Out-of-order / late generation is rejected
    expect(
      verifyPriorSameWriterCandidate({
        priorIntents: [validIntent],
        incoming: { ...baseIncoming, operationId: "tab-1:1", generation: 1 },
        currentRevision: 2,
        priorCandidateContent: priorContent,
        priorCandidateHash: hash(priorContent),
        priorEditGeneration: 2,
      }),
    ).toBeUndefined();

    // Different authored base revision is rejected
    expect(
      verifyPriorSameWriterCandidate({
        priorIntents: [{ ...validIntent, authoredBaseRevision: 1 }],
        incoming: baseIncoming,
        currentRevision: 2,
        priorCandidateContent: priorContent,
        priorCandidateHash: hash(priorContent),
        priorEditGeneration: 2,
      }),
    ).toBeUndefined();
  });

  it("matches or improves on main across fixed-seed randomized single-tab, multi-writer, agent, Blocks, emoji, and Chinese runs", () => {
    const hash = (value: string) =>
      `sha256:${createHash("sha256").update(value).digest("hex")}`;
    const hasLoneSurrogate = (text: string) => {
      for (let i = 0; i < text.length; i += 1) {
        const code = text.charCodeAt(i);
        if (code >= 0xd800 && code <= 0xdbff) {
          const next = text.charCodeAt(i + 1);
          if (!(next >= 0xdc00 && next <= 0xdfff)) return true;
          i += 1;
        } else if (code >= 0xdc00 && code <= 0xdfff) {
          return true;
        }
      }
      return false;
    };
    const createRng = (seed: number) => {
      let state = seed >>> 0;
      return () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 0x100000000;
      };
    };
    const words = [
      "Charlie",
      "alpha",
      "here",
      "before",
      "table",
      "5",
      "chairs",
      "ok",
      "🎉",
      "🎊",
      "你好",
      "世界",
    ] as const;
    const pick = (rng: () => number, items: readonly [string, ...string[]]) =>
      items[Math.floor(rng() * items.length)] ?? items[0];

    let mainDoubled = 0;
    let headDoubled = 0;
    let headWorseThanMain = 0;

    for (let seed = 1; seed <= 250; seed += 1) {
      const rng = createRng(seed * 7919);
      const baseWords = Array.from({ length: 3 + (seed % 2) }, () =>
        pick(rng, words),
      );
      const baseText = baseWords.join(" ");
      const agentWords = [...baseWords];
      agentWords[agentWords.length - (seed % 2 === 0 ? 2 : 1)] = "AG0k";
      const agentText = agentWords.join(" ");

      let suffix = "";
      const tokens: string[] = [];
      const saves: string[] = [];
      for (let step = 1; step <= 4; step += 1) {
        const roll = rng();
        if (roll < 0.5) {
          const tok = `U${step}x`;
          tokens.push(tok);
          suffix += ` ${tok}`;
        } else if (roll < 0.8) {
          const tok = `E${step}z`;
          tokens.push(tok);
          suffix += tok;
        } else if (suffix.includes(" ")) {
          suffix = suffix.slice(0, suffix.lastIndexOf(" "));
        } else {
          const tok = `U${step}x`;
          tokens.push(tok);
          suffix += ` ${tok}`;
        }
        saves.push(`${baseText}${suffix}`);
      }
      const expected = `${agentText}${suffix}`;

      const run = (usePrior: boolean) => {
        let current = agentText;
        let rev = 1;
        const intents: PriorDocumentBodyIntent[] = [
          {
            writerId: "mcp:edit-document",
            operationId: "agent:1",
            authoredBaseRevision: 0,
            committedRevision: 1,
            affectedBlockIndexes: [0],
            canonicalChanged: true,
            candidateHash: hash(agentText),
            displacedCheckpointId: null,
          },
        ];
        let last: { content: string; generation: number } | null = null;
        let doubled = false;
        for (let i = 0; i < saves.length; i += 1) {
          const cand = saves[i] ?? "";
          const gen = i + 1;
          const incoming = {
            writerId: "browser:user@example.test:tab-1",
            operationId: `tab-1:${gen}`,
            generation: gen,
            authoredBaseRevision: 0,
          };
          const verified = usePrior
            ? verifyPriorSameWriterCandidate({
                priorIntents: intents,
                incoming,
                currentRevision: rev,
                priorCandidateContent: last?.content,
                priorCandidateHash: last ? hash(last.content) : undefined,
                priorEditGeneration: last?.generation,
              })
            : undefined;
          const res = mergeDocumentBodyIntents({
            authoredBaseContent: baseText,
            authoredCandidateContent: cand,
            currentContent: current,
            currentRevision: rev,
            incoming,
            priorIntents: [...intents],
            ...(verified ? { priorSameWriterCandidate: verified } : {}),
          });
          if (res.status !== "resolved" || res.displaced)
            return { ok: false, doubled };
          expect(hasLoneSurrogate(res.content)).toBe(false);
          const changed = res.content !== current;
          if (changed) {
            current = res.content;
            rev += 1;
          }
          intents.push({
            ...incoming,
            committedRevision: rev,
            affectedBlockIndexes: res.changedBlockIndexes,
            canonicalChanged: changed,
            candidateHash: hash(cand),
            displacedCheckpointId: null,
          });
          last = { content: cand, generation: gen };
          for (const tok of tokens) {
            if (current.split(tok).length > cand.split(tok).length) {
              doubled = true;
            }
          }
        }
        return { ok: current === expected && !doubled, doubled };
      };

      const mainRes = run(false);
      const headRes = run(true);
      if (mainRes.doubled) mainDoubled += 1;
      if (headRes.doubled) headDoubled += 1;
      if (mainRes.ok && !headRes.ok) headWorseThanMain += 1;
      expect(headRes.ok).toBe(true);

      // Verify Blocks field merge keeps no lone surrogates on emoji/Chinese too.
      const blocksOut = mergeBlocksFieldEdits(
        baseText,
        `${baseText} ok`,
        agentText,
      );
      expect(hasLoneSurrogate(blocksOut.content)).toBe(false);
      expect(blocksOut.content).toContain("ok");
    }

    expect(mainDoubled).toBeGreaterThan(0);
    expect(headDoubled).toBe(0);
    expect(headWorseThanMain).toBe(0);
  });

  it("reports displacement instead of producing 'dogalog' when another writer extends a prior word at its edge", () => {
    const base = "red fox over the sunny hill";
    const prior = "red fox over the sunny hill cat";
    const current = "red dog over the sunny hill catalog";
    const candidate = "red fox over the sunny hill dog";
    const priorHash = "h:prior-cat";
    const priorIntents: PriorDocumentBodyIntent[] = [
      {
        writerId: "mcp:edit-document",
        operationId: "agent:1",
        authoredBaseRevision: 0,
        committedRevision: 1,
        affectedBlockIndexes: [0],
        canonicalChanged: true,
      },
      {
        writerId: "browser:user@example.test:tab-1",
        operationId: "tab-1:1",
        generation: 1,
        authoredBaseRevision: 0,
        committedRevision: 2,
        affectedBlockIndexes: [0],
        canonicalChanged: true,
        candidateHash: priorHash,
        displacedCheckpointId: null,
      },
      {
        writerId: "mcp:edit-document",
        operationId: "agent:2",
        authoredBaseRevision: 2,
        committedRevision: 3,
        affectedBlockIndexes: [0],
        canonicalChanged: true,
      },
    ];
    const incoming = {
      writerId: "browser:user@example.test:tab-1",
      operationId: "tab-1:2",
      generation: 2,
      authoredBaseRevision: 0,
    };
    const verified = verifyPriorSameWriterCandidate({
      priorIntents,
      incoming,
      currentRevision: 3,
      priorCandidateContent: prior,
      priorCandidateHash: priorHash,
      priorEditGeneration: 1,
    });
    expect(verified).toBeDefined();
    const res = mergeDocumentBodyIntents({
      authoredBaseContent: base,
      authoredCandidateContent: candidate,
      currentContent: current,
      currentRevision: 3,
      incoming,
      priorIntents,
      ...(verified ? { priorSameWriterCandidate: verified } : {}),
    });
    expect(res).toEqual({
      status: "resolved",
      content: "red dog over the sunny hill catalog",
      changedBlockIndexes: [],
      displaced: true,
    });
  });

  it("factors out an agreed replacement of a prior word and merges the remainder cleanly", () => {
    const base = "red fox over the sunny hill";
    const prior = "red fox over the sunny hill pony";
    const current = "red dog over the sunny hill wolf";
    const candidate = "red fox over the sunny hill wolf two";
    const priorHash = "h:prior-pony";
    const priorIntents: PriorDocumentBodyIntent[] = [
      {
        writerId: "mcp:edit-document",
        operationId: "agent:1",
        authoredBaseRevision: 0,
        committedRevision: 1,
        affectedBlockIndexes: [0],
        canonicalChanged: true,
      },
      {
        writerId: "browser:user@example.test:tab-1",
        operationId: "tab-1:1",
        generation: 1,
        authoredBaseRevision: 0,
        committedRevision: 2,
        affectedBlockIndexes: [0],
        canonicalChanged: true,
        candidateHash: priorHash,
        displacedCheckpointId: null,
      },
      {
        writerId: "mcp:edit-document",
        operationId: "agent:2",
        authoredBaseRevision: 2,
        committedRevision: 3,
        affectedBlockIndexes: [0],
        canonicalChanged: true,
      },
    ];
    const incoming = {
      writerId: "browser:user@example.test:tab-1",
      operationId: "tab-1:2",
      generation: 2,
      authoredBaseRevision: 0,
    };
    const verified = verifyPriorSameWriterCandidate({
      priorIntents,
      incoming,
      currentRevision: 3,
      priorCandidateContent: prior,
      priorCandidateHash: priorHash,
      priorEditGeneration: 1,
    });
    expect(verified).toBeDefined();
    const res = mergeDocumentBodyIntents({
      authoredBaseContent: base,
      authoredCandidateContent: candidate,
      currentContent: current,
      currentRevision: 3,
      incoming,
      priorIntents,
      ...(verified ? { priorSameWriterCandidate: verified } : {}),
    });
    expect(res).toEqual({
      status: "resolved",
      content: "red dog over the sunny hill wolf two",
      changedBlockIndexes: [0],
      displaced: false,
    });
  });

  it("never falls behind main across fixed-seed edge-extension and shared-replacement probes", () => {
    const createRng = (seed: number) => {
      let s = seed >>> 0;
      return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 0x100000000;
      };
    };
    const base = "red fox over the sunny hill";
    const priorWords = ["cat", "pony", "plan", "draft", "你好", "🎉"];
    const extensions = ["alog", "s", "ner", "ing", "世界", "🎊"];
    const replacements = ["dog", "wolf", "note", "final", "朋友", "🚀"];
    const tails = ["", " two", " more", " ok", " 很好"];
    let headWorseThanMain = 0;

    for (let seed = 1; seed <= 120; seed += 1) {
      const rng = createRng(seed * 6151);
      const w = priorWords[Math.floor(rng() * priorWords.length)] ?? "cat";
      const ext = extensions[Math.floor(rng() * extensions.length)] ?? "alog";
      const rep =
        replacements[Math.floor(rng() * replacements.length)] ?? "wolf";
      const tail =
        seed % 5 === 0
          ? ` ${w}`
          : (tails[Math.floor(rng() * tails.length)] ?? " two");
      const sharedReplacement = seed % 2 === 0;
      const prior = `${base} ${w}`;
      const current = sharedReplacement
        ? `red dog over the sunny hill ${rep}`
        : `red dog over the sunny hill ${w}${ext}`;
      const candidate = sharedReplacement
        ? `${base} ${rep}${tail}`
        : `${base} ${rep}`;
      const priorHash = `h:${seed}`;
      const priorIntents: PriorDocumentBodyIntent[] = [
        {
          writerId: "mcp:edit-document",
          operationId: "agent:1",
          authoredBaseRevision: 0,
          committedRevision: 1,
          affectedBlockIndexes: [0],
          canonicalChanged: true,
        },
        {
          writerId: "browser:user@example.test:tab-1",
          operationId: "tab-1:1",
          generation: 1,
          authoredBaseRevision: 0,
          committedRevision: 2,
          affectedBlockIndexes: [0],
          canonicalChanged: true,
          candidateHash: priorHash,
          displacedCheckpointId: null,
        },
        {
          writerId: "mcp:edit-document",
          operationId: "agent:2",
          authoredBaseRevision: 2,
          committedRevision: 3,
          affectedBlockIndexes: [0],
          canonicalChanged: true,
        },
      ];
      const incoming = {
        writerId: "browser:user@example.test:tab-1",
        operationId: "tab-1:2",
        generation: 2,
        authoredBaseRevision: 0,
      };
      const verified = verifyPriorSameWriterCandidate({
        priorIntents,
        incoming,
        currentRevision: 3,
        priorCandidateContent: prior,
        priorCandidateHash: priorHash,
        priorEditGeneration: 1,
      });
      const mainRes = mergeDocumentBodyIntents({
        authoredBaseContent: base,
        authoredCandidateContent: candidate,
        currentContent: current,
        currentRevision: 3,
        incoming,
        priorIntents,
      });
      const headRes = mergeDocumentBodyIntents({
        authoredBaseContent: base,
        authoredCandidateContent: candidate,
        currentContent: current,
        currentRevision: 3,
        incoming,
        priorIntents,
        ...(verified ? { priorSameWriterCandidate: verified } : {}),
      });
      const expected = sharedReplacement
        ? {
            status: "resolved",
            content: `red dog over the sunny hill ${rep}${tail}`,
            changedBlockIndexes: tail ? [0] : [],
            displaced: false,
          }
        : {
            status: "resolved",
            content: current,
            changedBlockIndexes: [],
            displaced: true,
          };
      expect(headRes).toEqual(expected);
      if (
        sharedReplacement &&
        mainRes.status === "resolved" &&
        headRes.status === "resolved" &&
        !mainRes.displaced &&
        headRes.displaced
      ) {
        headWorseThanMain += 1;
      }
    }
    expect(headWorseThanMain).toBe(0);
  });

  it("takes either side unchanged when the other made no edit", () => {
    expect(mergeBlocksFieldEdits("Same", "Same", "Theirs")).toEqual({
      content: "Theirs",
      moved: false,
    });
    expect(mergeBlocksFieldEdits("Same", "Mine", "Same")).toEqual({
      content: "Mine",
      moved: false,
    });
  });
});
