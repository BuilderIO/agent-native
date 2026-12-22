import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";

import { parse } from "yaml";

type Workflow = Record<string, unknown>;

it("pauses the docs site's Git builds through Netlify rate limits", () => {
  const workflow = parse(
    readFileSync(".github/workflows/deploy-docs-production.yml", "utf8"),
  ) as { jobs: Record<string, { steps: Workflow[] }> };
  const step = workflow.jobs["pause-netlify-builds"]?.steps.find(
    (candidate) => candidate.id === "pause",
  );
  const command = /<<'NODE'\n([\s\S]*?)\n\s*NODE/.exec(String(step?.run))?.[1];
  assert(command);
  const fakeNetlify = `
    let stopped = false;
    const limited = new Set(["GET", "PATCH"]);
    globalThis.fetch = async (_url, { method = "GET", body } = {}) => {
      if (limited.delete(method))
        return new Response(null, {
          status: 429,
          headers: { "retry-after": "0" },
        });
      if (method === "PATCH")
        stopped = JSON.parse(body).build_settings.stop_builds;
      return Response.json({
        build_settings: { repo_url: "repo", stop_builds: stopped },
      });
    };`;
  const outputDir = mkdtempSync(join(tmpdir(), "docs-cutover-"));
  const outputFile = join(outputDir, "output");
  try {
    execFileSync(
      "node",
      [
        "--experimental-strip-types",
        "--import",
        `data:text/javascript,${encodeURIComponent(fakeNetlify)}`,
      ],
      {
        input: command,
        stdio: ["pipe", "ignore", "pipe"],
        env: {
          ...process.env,
          GITHUB_OUTPUT: outputFile,
          NETLIFY_AUTH_TOKEN: "fixture",
        },
      },
    );
    assert.match(
      readFileSync(outputFile, "utf8"),
      /was_stopped=false\n[\s\S]*cutover_acquired=true\n$/,
    );
  } finally {
    rmSync(outputDir, { recursive: true, force: true });
  }
});
