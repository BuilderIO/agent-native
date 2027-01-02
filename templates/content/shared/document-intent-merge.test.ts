import { describe, expect, it } from "vitest";

import {
  hasWholeChange,
  bodyHoldsChanges,
  holdsLinesWhole,
  holdsSave,
  leavesOut,
  mergeBlocksFieldEdits,
  mergeByWord,
  mergeDocumentBodyIntents,
  shownOfChange,
  keepsMoreOf,
  lacksPieces,
  savedWithTyping,
  unsavedWordChanges,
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

describe("collaborative saves based on the displayed revision", () => {
  it.each([
    ["Ship", "Ship red car", "Ship cartoon", "Ship red car cartoon"],
    ["X", "Xcat", "Xtree", "Xcat tree"],
    ["Plan", "Plan mine", "Plan theirs", "Plan mine theirs"],
    ["Plan", "Plan mine", "Plan mine", "Plan mine"],
    ["Plan", "Plan mine more", "Plan mine", "Plan mine more"],
    ["Plan", "Plan mine", "Plan mine more", "Plan mine more"],
    ["Plan", "Plan go to the", "Plan the shop", "Plan go to the the shop"],
    ["Plan", "Plan\nNew", "Plan\nNew", "Plan\nNew"],
    ["Plan", "Plan\nNew line", "Plan\nNew", "Plan\nNew line"],
    ["Plan", "Plan\nNew", "Plan\nNew line", "Plan\nNew line"],
    ["- Plan", "- Plan\n- New", "- Plan\n- New", "- Plan\n- New"],
    ["- Plan", "- Plan\n- New line", "- Plan\n- New", "- Plan\n- New line"],
    ["- Plan", "- Plan\n- New", "- Plan\n- New line", "- Plan\n- New line"],
  ])(
    "keeps independent insertions intact after %s",
    (base, candidate, current, expected) => {
      expect(
        mergeDocumentBodyIntents({
          protectConcurrent: true,
          authoredBaseContent: base,
          authoredCandidateContent: candidate,
          currentContent: current,
          currentRevision: 2,
          incoming: {
            writerId: "browser:z",
            operationId: "z",
            authoredBaseRevision: 1,
          },
          priorIntents: [
            {
              writerId: "browser:a",
              operationId: "a",
              authoredBaseRevision: 1,
              committedRevision: 2,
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
    },
  );
});

describe("mergeByWord", () => {
  it.each([
    ["Send notes to Kate", "Send notes and slides to Kate", "Mail everyone"],
    ["Review the prices today", "Review the new prices today", "Review Friday"],
    ["We ship the plan in June", "We ship the big plan in June", "We postpone"],
    [
      "Budget is ten thousand euros",
      "Budget is ten hundred thousand euros",
      "Budget is two million euros",
    ],
    [
      "Meet on 12 May at noon",
      "Meet on 12 May sharp at noon",
      "Meet on 14 June",
    ],
    ["Plan the launch", "Plan for the launch", "Party tonight"],
    ["a big red plan now", "a big new red plan now", "one big blue plan now"],
  ])("keeps a rewritten line whole: %s", (base, agent, person) => {
    expect(mergeByWord(base, agent, person)).toEqual({
      content: person,
      setAside: true,
      clashes: true,
    });
  });

  it.each([
    ["one two three", "one new two three", "one X three", "one new X three"],
    ["one two three", "one two new three", "one X three", "one X new three"],
    [
      "sharp ten fort",
      "sharp Kane fort",
      "sharp plan ten note",
      "sharp plan Kane note",
    ],
    ["a two b", "a two b end", "a b", "a b end"],
    ["Charlie three", "Charlie new three", "Charlie", "Charlie new"],
    [
      "Milk\nBread\nEggs",
      "Milk\nRye bread\nEggs",
      "Fresh oat milk from the farm\nBread\nEggs and two packs of butter",
      "Fresh oat milk from the farm\nRye bread\nEggs and two packs of butter",
    ],
    [
      "Call Kate today",
      "Call Kate Smith today",
      "Do not forget to Call Kate today at noon or later",
      "Do not forget to Call Kate Smith today at noon or later",
    ],
    ["中文句子很长", "中文好句子很长", "中文句子很长了", "中文好句子很长了"],
  ])("puts words side by side: %s, %s, %s", (base, agent, person, both) => {
    expect(mergeByWord(base, agent, person)).toMatchObject({
      content: both,
      setAside: false,
    });
  });
});

describe("shownOfChange", () => {
  const list = "- [ ] task A\n- [ ] task B";
  it.each([
    ["the other box ticked", "- [x] task A\n- [ ] task B", "none"],
    ["the same box ticked", "- [ ] task A\n- [x] task B", "all"],
    ["both ticked", "- [x] task A\n- [x] task B", "all"],
    ["the same box on a moved line", "New\n- [ ] task A\n- [x] task B", "all"],
  ])("looks at the changed line: %s", (_name, body, shown) => {
    expect(shownOfChange(body, list, "- [ ] task A\n- [x] task B")).toBe(shown);
  });

  // The person typed the agent's word too, or took the same word out, but
  // somewhere else.
  it.each([
    [
      "in the next line",
      "Call Bob\nMeeting",
      "Call Bob today\nMeeting",
      "Call Bob\nPay the rent today",
    ],
    [
      "in a new line below",
      "Call Bob\nMeeting notes",
      "Call Bob today\nMeeting notes",
      "Call Bob\nPay the rent today\nMeeting notes",
    ],
    [
      "taken out further up the line",
      "a very long road and a nice walk home that is very far",
      "a very long road and a nice walk home that is far",
      "a long road and a nice walk home that is very far",
    ],
    [
      "at the other end of the line",
      "Call Bob about the plan for the spring launch",
      "Call Bob about the plan for the spring launch Today",
      "Today Call Bob about the plan for the spring launch",
    ],
    [
      "in a line where the agent added one",
      "Names\nPlan\nEnd",
      "Names\nKate\nPlan\nEnd",
      "Names\nPlan for Bob and Kate\nEnd",
    ],
  ])(
    "doesn't take the person's word for the agent's: %s",
    (_, was, after, body) => {
      expect(shownOfChange(body, was, after)).toBe("none");
    },
  );

  it.each([
    ["with more typed behind it", "Call Bob today, or later\nEnd", "some"],
    ["with a word typed behind it", "Call Bob today please\nEnd", "all"],
    ["with typing between", "Call Bob, maybe today\nEnd", "some"],
    ["twice", "Call Bob today today\nEnd", "some"],
    ["with the word before it changed", "Call Rob today\nEnd", "some"],
    ["in a line added below", "Call Bob today\nPay today\nEnd", "all"],
    ["with the line gone", "End", "none"],
  ])("finds the agent's word in its place %s", (_, body, shown) => {
    expect(shownOfChange(body, "Call Bob\nEnd", "Call Bob today\nEnd")).toBe(
      shown,
    );
  });

  it("doesn't take part of a word for the word", () => {
    expect(
      shownOfChange(
        "Outside paragraph.\nthe live editor",
        "Outside paragraph.\nthe live",
        "Outside edit.\nthe live",
      ),
    ).toBe("none");
  });
});

describe("holdsSave", () => {
  const was = "Alpha one\nBravo two\nEnd";
  const saved = "Alpha one\nBravo two w1\nEnd";
  it.each([
    ["as saved", saved, true],
    ["with more typed beside it", "Alpha one\nBravo two w0 w1 w2\nEnd", true],
    ["with the word before it gone", "Alpha one\nBravo w1\nEnd", true],
    ["without the word", "Alpha one\nBravo two\nEnd", false],
    ["with the word in another line", "Alpha w1\nBravo two\nEnd", false],
  ])("finds an editor's own save %s", (_, body, held) => {
    expect(holdsSave(body, was, saved)).toBe(held);
  });

  it("misses a save whose deletion isn't there", () => {
    expect(holdsSave(was, was, "Alpha\nBravo two\nEnd")).toBe(false);
    expect(holdsSave(was, was, was)).toBe(false);
  });
});

describe("leavesOut", () => {
  const was = "Milk Milk\nMilk open Milk Milk";
  it.each([
    [
      "nothing of an added word",
      ["Bob\nEnd", "Bob open\nEnd", "Bob now\nEnd", "Bob now open\nEnd"],
      false,
    ],
    [
      "an added word the page has as its own",
      ["Bob\nEnd", "Bob open\nEnd", "Bob\nopen\nEnd", "Bob\nopen\nEnd"],
      true,
    ],
    [
      "a deleted line that stays",
      [was, "Milk Milk", "Milk Milk\nMilk open Milk now Milk", null],
      true,
    ],
    [
      "a deleted line that stays with one word less",
      [was, "Milk Milk", "Milk\nMilk open Milk Milk", null],
      true,
    ],
    [
      "nothing when both took the same word out",
      ["Bob now\nEnd", "Bob\nEnd", "Bob\nEnd too", null],
      false,
    ],
  ] as const)("finds %s", (_, [before, after, page, merged], left) => {
    expect(leavesOut(merged ?? page, page, before, after)).toBe(left);
  });
});

describe("a deletion put back beside typing", () => {
  const base = "Plan\nBudget Spring\nEnd";
  it.each([
    [
      "a line behind the typing",
      "Plan more\nEnd",
      base,
      "Plan more\nBudget Spring\nEnd",
    ],
    ["another line", "Plan\nEnd more", base, "Plan\nBudget Spring\nEnd more"],
    [
      "beside a newer save",
      "Plan\nEnd more",
      "Plan now\nBudget Spring\nEnd",
      "Plan now\nBudget Spring\nEnd more",
    ],
    ["a word typed over another", "Plan\nBudget Summer\nEnd", base, null],
  ])("%s", (_name, live, saved, content) => {
    expect(savedWithTyping(live, base, saved)).toBe(content);
  });
  it("has no place for a line it moved", () => {
    const page = "First line here\nSecond line there\nThird";
    expect(savedWithTyping("Third\nFirst line here", page, page)).toBeNull();
    expect(savedWithTyping("First Third line here", page, page)).toBeNull();
  });
});

describe("what an editor changed and never saved", () => {
  it.each([
    ["a deleted line", "Plan\nEnd", "Plan now\nBudget\nEnd", true, false],
    ["nothing", "Plan\nBudget\nEnd", "Plan now\nBudget\nEnd", false, false],
    ["a deletion saved since", "Plan\nEnd", "Plan now\nEnd", false, false],
    ["typing", "Plan\nBudget more\nEnd", "Plan now\nBudget\nEnd", false, true],
    ["one of two alike", "Plan\nBudget", "Plan\nBudget\nEnd", true, false],
    ["a word an agent deleted", "Plan\nBudget\nEnd", "Plan\nEnd", false, false],
  ])("tells %s", (_name, live, saved, deleted, typed) => {
    expect(unsavedWordChanges(live, "Plan\nBudget\nEnd", saved)).toEqual({
      deleted,
      typed,
    });
  });
});

describe("holdsLinesWhole", () => {
  it.each([
    ["Plan\nEnd", "Plan now\nBudget\nmy End"],
    ["Plan\n<empty-block/>\nEnd", "Plan\n<empty-block/>\nEnd here"],
    ["Plan\nPlan", "Plan Plan"],
    ["", "Plan"],
  ])("finds the lines of %j in %j", (before, body) => {
    expect(holdsLinesWhole(body, before)).toBe(true);
  });
  it.each([
    ["Cost 20", "Cost 200"],
    ["Ann", "Anna"],
    ["call Bob", "call B ob"],
    ["call Bob", "call B\nob"],
    ["Ship Friday", "Ship Monday\nReview Friday"],
    [
      "First line here there\nThird",
      "First line here\nSecond line there\nThird",
    ],
    ["Plan\nEnd", "End\nPlan"],
    ["Plan\nPlan", "Plan\nEnd"],
    ["Budget Spring", "Budget now Spring"],
  ])("doesn't find those of %j in %j", (before, body) => {
    expect(holdsLinesWhole(body, before)).toBe(false);
  });
});

describe("words and lines put at the same spot", () => {
  it.each([
    [
      "Budget review\nEnd",
      "Budget now\nNotes\nEnd",
      "Budget now review\nNotes\nEnd",
    ],
    ["Budget\nAgent\nEnd", "Budget now\nEnd", "Budget now\nAgent\nEnd"],
    [
      "Budget review\nAgent\nEnd",
      "Budget now\nNotes\nEnd",
      "Budget now review\nNotes\nAgent\nEnd",
    ],
    ["Budget\nBig End", "Budget\nNotes\nmy End", "Budget\nNotes\nmy Big End"],
  ])("keeps each in its line: %j and %j", (mine, theirs, content) => {
    expect(mergeByWord("Budget\nEnd", mine, theirs)).toEqual({
      content,
      setAside: false,
      clashes: false,
    });
  });
});

describe("lines typed beside a word someone else changed", () => {
  it.each([
    ["Budget\nSpring event\nAgenda", "Budget\nWinter event\nAgenda"],
    ["Budget\nAgenda\nSpring", "Budget\nAgenda\nWinter"],
    ["Budget\nSpring\nAgenda", "Budget\nWinter\nAgenda"],
  ])("keeps both: %j", (page, merged) => {
    expect(mergeByWord("Budget\nSpring", "Budget\nWinter", page)).toEqual({
      content: merged,
      setAside: false,
      clashes: false,
    });
  });

  it("still sets the change aside where the lines around the word were joined or replaced", () => {
    expect(
      mergeByWord("Budget\nSpring", "Budget\nWinter", "Budget Summer"),
    ).toMatchObject({ setAside: true });
  });
});

describe("pieces of a change a saved body lacks", () => {
  it("counts words with someone else's beside them as there", () => {
    const [before, after] = ["Budget\nSpring", "Budget review\nWinter"];
    expect(
      lacksPieces("Budget approved review\nWinter event", before, after),
    ).toEqual([false, false]);
    expect(
      lacksPieces("Budget approved review\nSpring", before, after),
    ).toEqual([false, true]);
    expect(lacksPieces("Budget approved\nSpring event", before, after)).toEqual(
      [true, true],
    );
  });
});

describe("typing a displaced text keeps and the page lacks", () => {
  it.each([
    // Someone else deleted a word beside it and typed in the same line.
    ["one two", "six one nine two", "six onenine five", "ten eleven", true],
    ["one two", "one four two", "four two", "ten", true],
    ["Kate new", "Kate new today new", "new today new", "Agent", true],
    // It is still on the page, only elsewhere in the line.
    ["one two", "one four two", "six four ten", "six four nine", false],
    // Nobody took it from the page: that text never had it.
    ["Plan", "Plan today", "Plan tomorrow", "Plan approved", false],
    // The base had as many.
    ["new Plan", "new Plan new", "new Plan", "Agent", false],
  ])("%s, %s: %s / %s", (before, after, kept, page, more) => {
    expect(keepsMoreOf(kept, page, before, after)).toBe(more);
  });
});

describe("hasWholeChange", () => {
  const before = "Opening line.\nNeighbour line.";
  const typed = "Opening line. Typed\nNeighbour line.";
  it.each([
    ["alone", typed, typed],
    ["beside an added word", typed, `${typed} Agent`],
    ["beside a rewritten line", typed, "Opening line. Typed\nAnother text."],
    ["typed further", typed, "Opening line. Typedx\nNeighbour line."],
    [
      "typed further beside a rewritten line",
      typed,
      "Opening line. Typedx\nAnother text.",
    ],
    [
      "a deletion",
      "Opening line.\nNeighbour.",
      "Opening line. Agent\nNeighbour.",
    ],
  ])("finds it %s", (_case, after, body) => {
    expect(hasWholeChange(body, before, after)).toBe(true);
  });
  it.each([
    ["the typing is not there", typed, "Opening line.\nAnother text."],
    [
      "half the typing is there",
      "Opening line. Typed two\nNeighbour line.",
      "Opening line. Typed\nAnother text.",
    ],
    [
      "the deleted word is there",
      "Opening line.\nNeighbour.",
      `${before} Agent`,
    ],
    ["the deleted line is there", "Opening line.", `${before} Agent`],
    ["everything deleted is there", "", `${before} Agent`],
    [
      "the typing is in another line",
      typed,
      "Opening line.\nNeighbour line. Typed",
    ],
  ])("doesn't when %s", (_case, after, body) => {
    expect(hasWholeChange(body, before, after)).toBe(false);
  });
  it.each([
    [
      "Budget\nContract",
      "Budget approved today\nContract approved",
      "Budget today\nContract approved",
    ],
    [
      "Draft\nFinal",
      "Draft due Friday\nFinal due Friday",
      "Draft due\nFinal due Friday",
    ],
    [
      "Apples\nOranges",
      "Apples cost $20\nOranges cost $20",
      "Apples cost\nOranges cost $20",
    ],
    [
      "Arrive\nDepart",
      "Arrive in Berlin\nDepart Berlin",
      "Arrive in\nDepart Berlin",
    ],
  ])(
    "doesn't when a word typed twice is there once: %j",
    (typedOn, draft, body) => {
      expect(hasWholeChange(body, typedOn, draft)).toBe(false);
    },
  );
});
