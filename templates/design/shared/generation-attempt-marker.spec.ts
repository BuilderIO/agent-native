import { describe, expect, it } from "vitest";

import {
  classifyGenerationAttemptMarker,
  readGenerationAttemptMarker,
} from "./generation-attempt-marker";

const first = "attempt_1234567890abcdef";
const second = "attempt_2234567890abcdef";

describe("readGenerationAttemptMarker", () => {
  it("separates no attempt yet from unreadable data", () => {
    expect(readGenerationAttemptMarker(null)).toEqual({
      status: "readable",
      attemptId: null,
    });
    expect(readGenerationAttemptMarker("{}")).toEqual({
      status: "readable",
      attemptId: null,
    });
    expect(readGenerationAttemptMarker(undefined)).toEqual({
      status: "unreadable",
    });
    expect(readGenerationAttemptMarker("{not json")).toEqual({
      status: "unreadable",
    });
    expect(readGenerationAttemptMarker({ lastGenerationAttemptId: 7 })).toEqual(
      { status: "unreadable" },
    );
    expect(
      readGenerationAttemptMarker({ lastGenerationAttemptId: "short" }),
    ).toEqual({ status: "unreadable" });
  });

  it("reads a valid marker from an object or JSON string", () => {
    const data = { lastGenerationAttemptId: first };
    expect(readGenerationAttemptMarker(data)).toEqual({
      status: "readable",
      attemptId: first,
    });
    expect(readGenerationAttemptMarker(JSON.stringify(data))).toEqual({
      status: "readable",
      attemptId: first,
    });
  });
});

describe("classifyGenerationAttemptMarker", () => {
  const readable = (attemptId: string | null) =>
    ({ status: "readable", attemptId }) as const;

  it("confirms output only when the marker moved", () => {
    expect(classifyGenerationAttemptMarker(null, readable(first))).toBe(
      "has_output",
    );
    expect(classifyGenerationAttemptMarker(first, readable(second))).toBe(
      "has_output",
    );
    expect(classifyGenerationAttemptMarker(first, readable(first))).toBe(
      "no_output",
    );
    expect(classifyGenerationAttemptMarker(null, readable(null))).toBe(
      "no_output",
    );
  });

  it("stays unknown when the evidence is missing or went backwards", () => {
    expect(
      classifyGenerationAttemptMarker(first, { status: "unreadable" }),
    ).toBe("unknown");
    expect(classifyGenerationAttemptMarker(first, readable(null))).toBe(
      "unknown",
    );
  });
});
