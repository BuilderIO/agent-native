import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  previewPullRequestNumbers,
  cleanupSiteNames,
  mergeDeployTargets,
  parseNetlifyDeployIdFromPreviewUrl,
  previewBranchForPullRequest,
  previewDeployTitlePrefix,
  previewEnvironmentForSite,
} from "./cleanup-netlify-pr-previews.ts";
import { previewEligibleSiteNames } from "./netlify-pr-preview-targets.ts";

const scriptPath = fileURLToPath(
  new URL("./cleanup-netlify-pr-previews.ts", import.meta.url),
);
const fetchFixture = `globalThis.fetch = async (input, options) => {
  const url = new URL(
    typeof input === "string" || input instanceof URL ? input : input.url,
  );

  if (url.hostname === "api.github.com") {
    if (url.pathname.endsWith("/pulls/1")) {
      return new Response(JSON.stringify({ state: "closed" }));
    }
    return new Response("[]");
  }

  if (url.hostname === "api.netlify.com") {
    if (options?.method === "DELETE") {
      return new Response(process.env.NETLIFY_DELETE_BODY, { status: 405 });
    }
    return new Response(
      JSON.stringify([
        {
          id: "deploy-1",
          branch: "pr-1",
          title: "GitHub Actions PR preview #1 fixture",
        },
      ]),
    );
  }

  throw new Error(\`Unexpected fixture request to \${url.hostname}\`);
};`;
const fetchFixtureUrl = `data:text/javascript;base64,${Buffer.from(fetchFixture).toString("base64")}`;

function runClosedPrSweep(deleteBody: string) {
  return spawnSync(
    process.execPath,
    [
      "--experimental-strip-types",
      "--import",
      fetchFixtureUrl,
      scriptPath,
      "--sweep-closed",
      "--site",
      "analytics",
    ],
    {
      encoding: "utf8",
      env: {
        ...process.env,
        GITHUB_REPOSITORY: "example/repo",
        GITHUB_TOKEN: "test-token",
        NETLIFY_AUTH_TOKEN: "test-token",
        NETLIFY_DELETE_BODY: deleteBody,
      },
    },
  );
}

test("limits PR preview cleanup to the requested eligible app", () => {
  assert.deepEqual(cleanupSiteNames("analytics"), ["analytics"]);
  assert.throws(() => cleanupSiteNames("unknown"), /Ineligible/);
  assert.throws(() => cleanupSiteNames(""), /Ineligible/);
  assert.deepEqual(cleanupSiteNames(), previewEligibleSiteNames());
});

test("parses Netlify preview deploy ids from environment URLs", () => {
  assert.equal(
    parseNetlifyDeployIdFromPreviewUrl(
      "https://6aa3e9d806622328c60f6b62--beta-agent-native-factory.netlify.app",
    ),
    "6aa3e9d806622328c60f6b62",
  );
  assert.equal(parseNetlifyDeployIdFromPreviewUrl(""), null);
  assert.equal(parseNetlifyDeployIdFromPreviewUrl("https://example.com"), null);
});

test("builds stable PR preview identifiers", () => {
  assert.equal(previewBranchForPullRequest(4769), "pr-4769");
  assert.equal(
    previewDeployTitlePrefix(4769),
    "GitHub Actions PR preview #4769 ",
  );
  assert.equal(previewEnvironmentForSite(4769, "factory"), "pr-4769-factory");
});

test("deduplicates deploy targets across collection sources", () => {
  const merged = mergeDeployTargets(
    new Map([
      [
        "site-a:deploy-1",
        {
          deployId: "deploy-1",
          siteId: "site-a",
          siteName: "factory",
          source: "github",
        },
      ],
    ]),
    new Map([
      [
        "site-a:deploy-1",
        {
          deployId: "deploy-1",
          siteId: "site-a",
          siteName: "factory",
          source: "netlify-branch",
        },
      ],
      [
        "site-b:deploy-2",
        {
          deployId: "deploy-2",
          siteId: "site-b",
          siteName: "clips",
          source: "netlify-branch",
        },
      ],
    ]),
  );

  assert.deepEqual(merged, [
    {
      deployId: "deploy-2",
      siteId: "site-b",
      siteName: "clips",
      source: "netlify-branch",
    },
    {
      deployId: "deploy-1",
      siteId: "site-a",
      siteName: "factory",
      source: "netlify-branch",
    },
  ]);
});

test("sweeps only PRs that still have a GitHub Actions preview deploy", () => {
  assert.deepEqual(
    previewPullRequestNumbers([
      { branch: "pr-12", title: "GitHub Actions PR preview #12 abc" },
      { branch: "pr-12", title: "GitHub Actions PR preview #12 def" },
      { branch: "pr-7", title: "GitHub Actions PR preview #7 abc" },
      { branch: "pr-9", title: "Deploy from a person" },
      { branch: "pr-10", title: "GitHub Actions PR preview #11 abc" },
      { branch: "main", title: "GitHub Actions PR preview #3 abc" },
      { branch: null, title: null },
    ]),
    [7, 12],
  );
});

test("defers an uploading deploy delete to the next scheduled sweep", () => {
  const result = runClosedPrSweep(
    JSON.stringify({
      code: 405,
      message: "Cannot delete a deploy in the uploading state",
    }),
  );

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /still uploading/i);
});

test("defers preparing and new deploy deletes to the next scheduled sweep", () => {
  for (const state of ["preparing", "new"]) {
    const result = runClosedPrSweep(
      JSON.stringify({
        code: 405,
        message: `Cannot delete a deploy in the ${state} state`,
      }),
    );

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stderr, new RegExp(`still ${state}`, "i"));
  }
});

test("keeps unrelated deploy delete failures observable", () => {
  const result = runClosedPrSweep(
    JSON.stringify({ code: 405, message: "Delete is not permitted" }),
  );

  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /failed with 405/);
  assert.match(result.stderr, /Delete is not permitted/);
});
