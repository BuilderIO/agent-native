import { describe, expect, it } from "vitest";

import {
  GITHUB_API_BASE_URL,
  GITHUB_WEB_BASE_URL,
  encodePathSegments,
  gitHubHeaders,
  readRecord,
  readString,
  repositoryPath,
  trimBaseUrl,
} from "./github-api.js";

describe("GitHub base URLs", () => {
  it("point at github.com and its REST API", () => {
    expect(GITHUB_API_BASE_URL).toBe("https://api.github.com");
    expect(GITHUB_WEB_BASE_URL).toBe("https://github.com");
  });
});

describe("trimBaseUrl", () => {
  it.each([
    {
      url: "https://ghe.example.test/api/v3",
      expected: "https://ghe.example.test/api/v3",
    },
    {
      url: "https://ghe.example.test/api/v3/",
      expected: "https://ghe.example.test/api/v3",
    },
    {
      url: "https://ghe.example.test/api/v3///",
      expected: "https://ghe.example.test/api/v3",
    },
  ])("drops only trailing slashes from $url", ({ url, expected }) => {
    expect(trimBaseUrl(url)).toBe(expected);
  });
});

describe("gitHubHeaders", () => {
  it("sends the bearer token, JSON accept header and pinned API version", () => {
    expect(gitHubHeaders("ghs_test", false)).toStrictEqual({
      Accept: "application/vnd.github+json",
      Authorization: "Bearer ghs_test",
      "X-GitHub-Api-Version": "2022-11-28",
    });
  });

  it("adds a JSON content type only when the request has a body", () => {
    expect(gitHubHeaders("ghs_test", true)).toStrictEqual({
      Accept: "application/vnd.github+json",
      Authorization: "Bearer ghs_test",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
    });
  });
});

describe("repositoryPath", () => {
  it.each([
    {
      owner: "BuilderIO",
      repo: "agent-native",
      expected: "/repos/BuilderIO/agent-native",
    },
    {
      owner: "a_b-c",
      repo: "site.github.io",
      expected: "/repos/a_b-c/site.github.io",
    },
    { owner: "o", repo: "...", expected: "/repos/o/..." },
    {
      owner: "o".repeat(100),
      repo: "r",
      expected: `/repos/${"o".repeat(100)}/r`,
    },
  ])("builds $expected", ({ owner, repo, expected }) => {
    expect(repositoryPath({ owner, repo })).toBe(expected);
  });

  it.each([
    { name: "a slash", value: "a/b" },
    { name: "a space", value: "a b" },
    { name: "a query", value: "a?b" },
    { name: "nothing", value: "" },
    { name: "a single dot", value: "." },
    { name: "two dots", value: ".." },
    { name: "101 characters", value: "o".repeat(101) },
    { name: "a trailing newline", value: "repo\n" },
  ])("rejects a repository name with $name", ({ value }) => {
    expect(() => repositoryPath({ owner: "BuilderIO", repo: value })).toThrow(
      `Invalid GitHub repository "${value}". Expected letters, numbers, dot, underscore, or hyphen.`,
    );
  });

  it("names the owner when the owner is the bad part", () => {
    expect(() => repositoryPath({ owner: "..", repo: "agent-native" })).toThrow(
      'Invalid GitHub owner "..". Expected letters, numbers, dot, underscore, or hyphen.',
    );
  });
});

describe("encodePathSegments", () => {
  it("encodes each segment and keeps the slashes between them", () => {
    expect(encodePathSegments("docs/a b/c#d?.md")).toBe(
      "docs/a%20b/c%23d%3F.md",
    );
  });

  it("leaves a plain path unchanged", () => {
    expect(encodePathSegments("docs/guide/intro.md")).toBe(
      "docs/guide/intro.md",
    );
  });
});

describe("readRecord", () => {
  it("returns a plain object as is", () => {
    const value = { sha: "abc" };
    expect(readRecord(value)).toBe(value);
  });

  it.each([
    { name: "null", value: null },
    { name: "undefined", value: undefined },
    { name: "an array", value: [{ sha: "abc" }] },
    { name: "a string", value: "abc" },
    { name: "a number", value: 1 },
    { name: "true", value: true },
  ])("returns null for $name", ({ value }) => {
    expect(readRecord(value)).toBeNull();
  });
});

describe("readString", () => {
  it("returns a non-empty string", () => {
    expect(readString("main")).toBe("main");
  });

  it.each([
    { name: "an empty string", value: "" },
    { name: "a number", value: 1 },
    { name: "null", value: null },
    { name: "an object", value: { value: "main" } },
  ])("returns null for $name", ({ value }) => {
    expect(readString(value)).toBeNull();
  });
});
