import { describe, expect, it } from "vitest";

import { parseAppCapabilityManifest, resolveManifestPath } from "./routing.js";

describe("app manifest routing", () => {
  it("joins named screens with only their own entity actions", () => {
    const manifest = parseAppCapabilityManifest({
      identity: {
        appId: "fleet",
        displayName: "Fleet",
        aliases: [" Build farm "],
      },
      routing: {
        domainSummary: "Builds",
        canonicalIntentPhrases: ["check jobs"],
        entityNouns: ["runner"],
        negativeDisambiguators: ["delivery"],
      },
      defaultScreen: "jobs",
      screens: {
        jobs: { route: "/jobs", aliases: ["queue"], tools: ["list"] },
        job: { show: { template: "/jobs/{jobId}", actions: ["inspect"] } },
        external: { path: "https://example.org/" },
      },
      entities: {
        task: { show: "job", actions: ["retry"] },
        runner: { screen: "jobs", tools: ["filter"] },
        other: { screen: "unknown", actions: ["ignore"] },
      },
      guide: "Review the queue",
      viewPolicy: {
        list: "open",
        retry: "keep",
        inspect: "reveal",
        other: "unknown",
      },
    });
    expect(manifest).toEqual({
      aliases: ["Fleet", "Build farm"],
      domain: "Builds",
      intents: ["check jobs"],
      nouns: ["runner"],
      negatives: ["delivery"],
      landing: "/jobs",
      guide: "Review the queue",
      viewPolicy: { list: "open", retry: "keep", inspect: "reveal" },
      screens: [
        {
          path: "/jobs",
          phrases: ["queue", "jobs"],
          actions: ["list", "filter"],
        },
        {
          path: "/jobs/{jobId}",
          phrases: ["job"],
          actions: ["inspect", "retry"],
        },
      ],
    });
  });

  it("prefers the explicit landing page and current routing fields in array manifests", () => {
    expect(
      parseAppCapabilityManifest({
        appId: "notes",
        displayName: "Notes",
        aliases: ["Notebook"],
        identity: { displayName: "Old", aliases: ["Old"] },
        landingPath: "/recent?sort=date#today",
        defaultPath: "/archive",
        routing: {
          domain: "Writing",
          intents: ["write"],
          nouns: ["note"],
          negatives: ["music"],
        },
        screens: [
          {
            id: "note",
            path: "/notes/:id",
            phrases: ["read"],
            actions: ["open"],
          },
          { id: "all", template: "/all", default: true, intents: ["browse"] },
          { show: "/about" },
          null,
        ],
        entities: [{ screen: "note", tools: ["share"] }],
      }),
    ).toEqual({
      aliases: ["Notes", "Notebook"],
      domain: "Writing",
      intents: ["write"],
      nouns: ["note"],
      negatives: ["music"],
      landing: "/recent?sort=date#today",
      viewPolicy: {},
      screens: [
        {
          path: "/notes/:id",
          phrases: ["read", "note"],
          actions: ["open", "share"],
        },
        { path: "/all", phrases: ["browse", "all"], actions: [] },
        { path: "/about", phrases: [], actions: [] },
      ],
    });
  });

  it("skips unresolved default screens before choosing a static landing page", () => {
    const manifest = parseAppCapabilityManifest({
      id: "docs",
      defaultPath: "/docs/:missing",
      screens: {
        detail: { pathTemplate: "/docs/{id}", default: true },
        home: { show: { path: "/home" }, isDefault: true },
        other: { show: { route: "/other" }, default: true },
      },
      routing: {
        description: "Library",
        intentPhrases: ["find"],
        entities: ["book"],
      },
    });
    expect(manifest).toMatchObject({
      landing: "/home",
      domain: "Library",
      intents: ["find"],
      nouns: ["book"],
    });
    expect(manifest?.screens.map((screen) => screen.path)).toEqual([
      "/docs/{id}",
      "/home",
      "/other",
    ]);
    expect(
      parseAppCapabilityManifest({ id: "docs", defaultPath: "/index" })
        ?.landing,
    ).toBe("/index");
  });

  it("only selects a declared default and ignores non-string paths", () => {
    const manifest = parseAppCapabilityManifest({
      id: "docs",
      screens: [
        { path: 42 },
        { path: "/recent" },
        { path: "/home", default: true },
      ],
    });
    expect(manifest?.landing).toBe("/home");
    expect(manifest?.screens.map((screen) => screen.path)).toEqual([
      "/recent",
      "/home",
    ]);
  });

  it("requires an identity and drops unusable optional fields", () => {
    for (const invalid of [
      null,
      [],
      false,
      "app",
      {},
      { id: 42 },
      { identity: { appId: "" } },
    ])
      expect(parseAppCapabilityManifest(invalid)).toBeUndefined();
    expect(
      parseAppCapabilityManifest({
        id: "app",
        aliases: "ignored",
        guide: 42,
        screens: [null, {}],
      }),
    ).toStrictEqual({
      aliases: [],
      domain: "",
      intents: [],
      nouns: [],
      negatives: [],
      screens: [],
      viewPolicy: {},
    });
  });

  it("limits the number of screens and trims and bounds routing hints", () => {
    const phrase = "x".repeat(410);
    const manifest = parseAppCapabilityManifest({
      id: "app",
      aliases: [
        null,
        123,
        "  ",
        " short ",
        ...Array.from({ length: 55 }, () => phrase),
      ],
      guide: phrase,
      screens: Array.from({ length: 101 }, (_, i) => ({ path: "/" + i })),
    });
    expect(manifest?.aliases).toEqual([
      "short",
      ...Array.from({ length: 49 }, () => phrase.slice(0, 200)),
    ]);
    expect(manifest?.guide).toBe(phrase.slice(0, 400));
    expect(manifest?.screens).toHaveLength(100);
    expect(manifest?.screens.at(-1)?.path).toBe("/99");
  });
});

describe("manifest paths", () => {
  it("substitutes all owned parameters and encodes values without changing query or fragment delimiters", () => {
    expect(
      resolveManifestPath("/jobs/:jobId/{fileName}?id=:jobId#output", {
        jobId: 0,
        fileName: "a ?#%",
      }),
    ).toBe("/jobs/0/a%20%3F%23%25?id=0#output");
    expect(resolveManifestPath("/jobs/:toString", {})).toBeUndefined();
    for (const id of [".", ".."])
      expect(resolveManifestPath("/jobs?selected=:id", { id })).toBeUndefined();
    for (const id of [null, undefined, {}, true, "", ".", "..", "a/b", "a\\b"])
      expect(resolveManifestPath("/jobs/{id}", { id })).toBeUndefined();
  });

  it("accepts only bounded, local paths that survive URL normalization", () => {
    const longest = "/" + "x".repeat(1023);
    expect(resolveManifestPath(longest, {})).toBe(longest);
    expect(resolveManifestPath("/", {})).toBe("/");
    for (const path of [
      "",
      "relative",
      "//other.test/path",
      "/a/../b",
      "/a/./b",
      "/has space",
      "/a\tb",
      "/a\\b",
      "/a%2Fb",
      "/a%5cb",
      longest + "x",
    ])
      expect(resolveManifestPath(path, {})).toBeUndefined();
  });
});
