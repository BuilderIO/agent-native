import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, describe, it } from "node:test";

import { parse } from "yaml";

import {
  isTrackedRepositoryTest,
  needsNoFixProof,
  parseProofCommand,
  parseReports,
  bindMergeBase,
} from "./feedback-fix-proof.ts";

const SCRIPT = resolve(import.meta.dirname, "feedback-fix-proof.ts");
const repo = mkdtempSync(join(tmpdir(), "feedback-fix-proof-"));
after(() => rmSync(repo, { recursive: true, force: true }));

const git = (...args: string[]) =>
  spawnSync("git", args, { cwd: repo, encoding: "utf8" }).stdout.trim();
git("init", "-q", "-b", "main");
git("config", "user.email", "t@example.com");
git("config", "user.name", "t");
writeFileSync(join(repo, "app.txt"), "broken\n");
writeFileSync(
  join(repo, "app.test.mjs"),
  'import assert from "node:assert/strict";\nimport { readFileSync } from "node:fs";\nimport { test } from "node:test";\ntest("app is fixed", () => assert.match(readFileSync("app.txt", "utf8"), /fixed/));\n',
);
writeFileSync(
  join(repo, "always.test.mjs"),
  'import assert from "node:assert/strict";\nimport { test } from "node:test";\ntest("always passes", () => assert.ok(true));\n',
);
mkdirSync(join(repo, "packages/demo/src"), { recursive: true });
writeFileSync(
  join(repo, "packages/demo/package.json"),
  JSON.stringify({ name: "demo", version: "1.0.0" }),
);
writeFileSync(join(repo, "packages/demo/src/example.test.mjs"), "");
git("add", "-A");
git("commit", "-qm", "base");
const base = git("rev-parse", "--short=9", "HEAD");
writeFileSync(join(repo, "app.txt"), "fixed\n");
git("add", "-A");
git("commit", "-qm", "fix");
const fix = git("rev-parse", "--short=9", "HEAD");
writeFileSync(
  join(repo, "always.test.mjs"),
  'import assert from "node:assert/strict";\nimport { test } from "node:test";\ntest("still passes", () => assert.ok(true));\n',
);
mkdirSync(join(repo, "e2e"));
writeFileSync(join(repo, "e2e", "notes.ts"), "deflaked\n");
git("add", "-A");
git("commit", "-qm", "test-only change");
const testOnly = git("rev-parse", "--short=9", "HEAD");
git("checkout", "-q", "-b", "docs-only");
mkdirSync(join(repo, "docs"));
writeFileSync(join(repo, "docs", "guide.mdx"), "# Guide\n");
writeFileSync(join(repo, "README.md"), "# Demo\n");
git("add", "-A");
git("commit", "-qm", "docs-only change");
git("checkout", "-q", "main");

const proven = (command: string) =>
  `  \`fix-proof: proven, red at 000000000 (exit 1), green at ${fix}: ${command}\``;
const gate = (body: string, baseSha = base) => {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    PR_BODY: body,
    BASE_SHA: baseSha,
  };
  delete env.NODE_TEST_CONTEXT;
  return spawnSync(process.execPath, [SCRIPT], {
    cwd: repo,
    encoding: "utf8",
    env,
  });
};

describe("parseReports", () => {
  it("reads proof and visual lines under each report", () => {
    const reports = parseReports(
      [
        "## Summary",
        "- https://example.com/not-a-report",
        "## Reports",
        "- [Voice report](https://app.slack.com/archives/C1/p1)",
        proven("grep -q fixed app.txt"),
        "- https://app.slack.com/archives/C1/p2",
        "  visual: https://example.com/before.png https://example.com/after.png",
        "- https://app.slack.com/archives/C1/p3",
      ].join("\r\n"),
    );
    assert.deepEqual(reports, [
      {
        link: "https://app.slack.com/archives/C1/p1",
        proven: [`${fix}\tgrep -q fixed app.txt`],
        visual: null,
      },
      {
        link: "https://app.slack.com/archives/C1/p2",
        proven: [],
        visual: [
          "https://example.com/before.png",
          "https://example.com/after.png",
        ],
      },
      {
        link: "https://app.slack.com/archives/C1/p3",
        proven: [],
        visual: null,
      },
    ]);
  });

  it("reads numbered and bare-URL reports under a decorated heading", () => {
    const reports = parseReports(
      [
        "## Reports (3)",
        "### Slack",
        "1. https://app.slack.com/a",
        "  visual: n/a",
        "  https://app.slack.com/b",
        "  visual: https://example.com/after.png",
        "   - https://app.slack.com/c",
        "  - visual: https://example.com/before.png https://example.com/after.png",
      ].join("\n"),
    );
    assert.deepEqual(
      reports?.map((r) => [r.link, r.visual !== null]),
      [
        ["https://app.slack.com/a", false],
        ["https://app.slack.com/b", false],
        ["https://app.slack.com/c", true],
      ],
    );
  });

  it("reads a lowercase reports heading", () => {
    assert.equal(
      parseReports("## reports\n- https://app.slack.com/a")?.length,
      1,
    );
  });

  it("counts any line with a URL as a report, whatever its format", () => {
    const reports = parseReports(
      "## Reports\nReport 1: https://app.slack.com/a\n        https://app.slack.com/b",
    );
    assert.deepEqual(
      reports?.map((r) => r.link),
      ["https://app.slack.com/a", "https://app.slack.com/b"],
    );
  });

  it("counts every URL after the Reports heading, whatever follows it", () => {
    const reports = parseReports(
      [
        "## Summary",
        "- https://example.com/not-a-report",
        "## Reports",
        "- https://app.slack.com/a and https://app.slack.com/b",
        "```sh",
        "## Notes",
        "```",
        "### Sentry",
        "- https://sentry.io/issues/1",
      ].join("\n"),
    );
    assert.deepEqual(
      reports?.map((r) => r.link),
      [
        "https://app.slack.com/a",
        "https://app.slack.com/b",
        "https://sentry.io/issues/1",
      ],
    );
  });

  it("finds the Reports heading after an unclosed fence-like line", () => {
    const reports = parseReports(
      "```pnpm test``` was run\n## Reports\n- https://app.slack.com/a",
    );
    assert.deepEqual(
      reports?.map((r) => r.link),
      ["https://app.slack.com/a"],
    );
  });

  it("reads a proof written on the report's own line", () => {
    const [report] = parseReports(
      `## Reports\n- https://app.slack.com/a ${proven("grep -q fixed app.txt").trim()}`,
    )!;
    assert.equal(report.link, "https://app.slack.com/a");
    assert.deepEqual(report.proven, [`${fix}\tgrep -q fixed app.txt`]);
  });

  it("reads a factory chat-health key as a report, since it has no URL", () => {
    const reports = parseReports(
      `## Reports\n\n- \`chat-health:design:2026-11-06\`\n\n${proven("pnpm --filter design exec vitest run a.spec.ts").trim()}`,
    )!;
    assert.equal(reports.length, 1);
    assert.equal(reports[0].link, "chat-health:design:2026-11-06");
    assert.deepEqual(reports[0].proven, [
      `${fix}\tpnpm --filter design exec vitest run a.spec.ts`,
    ]);
  });

  it("skips Fleet problem links, which are not reports", () => {
    const reports = parseReports(
      [
        "https://beta.agent-workspace.builder.io/fleet/inbox/12",
        "## Reports",
        "- https://app.slack.com/archives/C1/p1 ([Fleet](https://beta.agent-workspace.builder.io/fleet/inbox/7221))",
        "  https://agent-workspace.builder.io/fleet/inbox/7221/",
        proven("node --test app.test.mjs"),
        "",
        "https://beta.agent-workspace.builder.io/fleet/inbox/7221",
      ].join("\n"),
    );
    assert.deepEqual(reports, [
      {
        link: "https://app.slack.com/archives/C1/p1",
        proven: [`${fix}\tnode --test app.test.mjs`],
        visual: null,
      },
    ]);
  });

  it("returns null without a Reports section", () => {
    assert.equal(parseReports("## Summary\n- https://example.com"), null);
  });
});

describe("needsNoFixProof", () => {
  it("is true only when every changed path is a test, doc, or changeset", () => {
    assert.equal(
      needsNoFixProof([
        "packages/core/src/a.spec.ts",
        "templates/mail/e2e/inbox.ts",
        "packages/x/__tests__/y.ts",
        ".changeset/flaky.md",
        "packages/x/e2e/y.ts",
      ]),
      true,
    );
    assert.equal(
      needsNoFixProof([
        "packages/core/src/a.spec.ts",
        "packages/core/src/a.ts",
      ]),
      false,
    );
    assert.equal(needsNoFixProof(["packages/core/src/tests/helper.ts"]), false);
    assert.equal(needsNoFixProof(["tests/unit/a.ts"]), true);
    assert.equal(
      needsNoFixProof([
        "packages/core/docs/content/organizations-teams-permissions.mdx",
        "packages/core/docs/content/locales/de-DE/organizations-teams-permissions.mdx",
        ".changeset/org-domain-docs.md",
      ]),
      true,
    );
    assert.equal(needsNoFixProof(["README.md"]), true);
    assert.equal(
      needsNoFixProof([
        "templates/mail/changelog/2026-11-20-fix.md",
        "templates/mail/app/inbox.tsx",
      ]),
      false,
    );
    assert.equal(needsNoFixProof([".changeset/flaky.md"]), false);
    assert.equal(
      needsNoFixProof(["templates/mail/changelog/2026-11-20-fix.md"]),
      false,
    );
    assert.equal(needsNoFixProof([".agents/skills/x/SKILL.md"]), false);
    assert.equal(
      needsNoFixProof(["templates/analytics/.builder/skills/learn/SKILL.md"]),
      true,
    );
    for (const path of [
      "templates/analytics/.builder/skills/SKILL.md",
      "templates/analytics/.builder/skills/learn/nested/SKILL.md",
      "templates/analytics/.builder/skills/learn/helper.md",
      "xtemplates/analytics/.builder/skills/learn/SKILL.md",
      "packages/core/src/templates/builder-code-starter/.builder/skills/x/SKILL.md",
    ]) {
      assert.equal(needsNoFixProof([path]), false, path);
    }
    assert.equal(needsNoFixProof(["templates/mail/AGENTS.md"]), false);
    assert.equal(needsNoFixProof(["packages/core/docs/app.ts"]), false);
    assert.equal(needsNoFixProof([]), false);
  });
});

describe("parseProofCommand", () => {
  it("allows repository Vitest tests and Node test files", () => {
    assert.deepEqual(
      parseProofCommand(
        "pnpm --filter @agent-native/toolkit exec vitest run src/composer/useRealtimeVoiceMode.spec.ts --maxWorkers=2",
      ),
      [
        "pnpm",
        "--filter",
        "@agent-native/toolkit",
        "exec",
        "vitest",
        "run",
        "src/composer/useRealtimeVoiceMode.spec.ts",
        "--maxWorkers=2",
      ],
    );
    assert.deepEqual(
      parseProofCommand(
        "corepack pnpm --filter design exec vitest run app/x.spec.ts",
      ),
      ["pnpm", "--filter", "design", "exec", "vitest", "run", "app/x.spec.ts"],
    );
    assert.deepEqual(
      parseProofCommand("node --test scripts/feedback-fix-proof.test.ts"),
      ["node", "--test", "scripts/feedback-fix-proof.test.ts"],
    );
  });

  it("rejects arbitrary executables, inline code, and traversal paths", () => {
    for (const command of [
      "node -e process.exit(0)",
      "curl https://example.com/payload",
      "pnpm exec node -e process.exit(0)",
      "corepack node -e process.exit(0)",
      "pnpm --filter ../../outside exec vitest run test.spec.ts",
      "node --test ../outside.test.ts",
      "pnpm --filter design exec vitest run app.spec.ts --config vitest.config.ts",
    ])
      assert.equal(parseProofCommand(command), null, command);
  });
});

describe("isTrackedRepositoryTest", () => {
  it("requires a tracked test path within the selected workspace", () => {
    assert.equal(
      isTrackedRepositoryTest(
        [
          "pnpm",
          "--filter",
          "demo",
          "exec",
          "vitest",
          "run",
          "src/example.test.mjs",
        ],
        repo,
      ),
      true,
    );
    assert.equal(
      isTrackedRepositoryTest(["node", "--test", "missing.test.mjs"], repo),
      false,
    );
    assert.equal(
      isTrackedRepositoryTest(
        [
          "pnpm",
          "--filter",
          "demo",
          "exec",
          "vitest",
          "run",
          "src/missing.test.mjs",
        ],
        repo,
      ),
      false,
    );
  });

  it("surfaces malformed workspace manifests instead of treating them as absent", () => {
    const manifest = join(repo, "packages/demo/package.json");
    const contents = readFileSync(manifest, "utf8");
    writeFileSync(manifest, "{");
    try {
      assert.throws(
        () =>
          isTrackedRepositoryTest(
            [
              "pnpm",
              "--filter",
              "demo",
              "exec",
              "vitest",
              "run",
              "src/example.test.mjs",
            ],
            repo,
          ),
        SyntaxError,
      );
    } finally {
      writeFileSync(manifest, contents);
    }
  });
});

describe("feedback-fix-proof", () => {
  it("runs report proofs in the required Lint and format CI check", () => {
    const workflow = readFileSync(
      resolve(import.meta.dirname, "../.github/workflows/ci.yml"),
      "utf8",
    );

    assert.match(
      workflow,
      /pull_request:\s*\n\s+types:\s*\[[^\]]*synchronize[^\]]*\]/,
    );
    // oracle-change: check each expanded checkout, including retries, instead of counting unrelated YAML lines.
    type Step = {
      name?: string;
      uses?: string;
      env?: Record<string, string>;
      with?: Record<string, unknown>;
      run?: string;
    };
    const jobs: Record<string, { steps?: Step[] }> = parse(workflow).jobs;
    for (const [name, job] of Object.entries(jobs)) {
      for (const step of job.steps ?? []) {
        if (step.uses?.startsWith("actions/checkout@")) {
          assert.equal(step.with?.["persist-credentials"], false, name);
        }
      }
    }
    assert.match(
      workflow,
      /has_reports: \$\{\{ steps\.feedback\.outputs\.has_reports \}\}/,
    );
    const lintJob = /^  lint:\n([\s\S]*?)(?=^  [\w-]+:\n)/m.exec(workflow)?.[1];
    assert.ok(lintJob, "the required Lint & format job exists");
    assert.match(
      lintJob,
      /if: needs\.change-scope\.outputs\.has_reports == 'true' && contains\(github\.event\.pull_request\.body, 'query-content-database-items\.navigation\.postgres\.integration\.test\.ts'\)[\s\S]*?trap 'rm -rf "\$DOCKER_CONFIG"' EXIT[\s\S]*?docker pull ghcr\.io\/builderio\/agent-native-ci-postgres-fallback:17-alpine[\s\S]*?docker logout ghcr\.io[\s\S]*?unset DOCKER_CONFIG GH_TOKEN[\s\S]*?docker run --pull=never/,
    );
    assert.match(lintJob, /pg_isready -h 127\.0\.0\.1 -U postgres/);
    assert.match(
      lintJob,
      /name: Restore Playwright browser cache for feedback proofs\n\s+if: needs\.change-scope\.outputs\.has_reports == 'true'\n[\s\S]*?name: Install Playwright Chromium for feedback proofs[\s\S]*?if: needs\.change-scope\.outputs\.has_reports == 'true'\n\s+run: pnpm exec playwright install --only-shell chromium[\s\S]*?name: Allow the downloaded Chromium sandbox for feedback proofs[\s\S]*?uses: \.\/\.github\/actions\/allow-playwright-sandbox[\s\S]*?name: Re-run feedback fix proofs/,
    );
    assert.match(
      lintJob,
      /if: \$\{\{ !cancelled\(\) && \(needs\.change-scope\.result != 'success' \|\| needs\.change-scope\.outputs\.lint == 'true' \|\| needs\.change-scope\.outputs\.has_reports == 'true'\) \}\}/,
    );
    const steps = jobs.lint.steps;
    assert.equal(steps?.[0]?.name, "Require a successful change scope");
    assert.match(steps?.[0]?.run ?? "", /exit 1/);
    assert.match(steps?.[1]?.uses ?? "", /^actions\/checkout@/);
    assert.equal(
      steps?.[0]?.env?.CHANGE_SCOPE_RESULT,
      "${{ needs.change-scope.result }}",
    );
    assert.match(
      workflow,
      /name: Lint & format[\s\S]*?Re-run feedback fix proofs/,
    );
    assert.match(
      workflow,
      /name: Re-run feedback fix proofs[\s\S]*?if: needs\.change-scope\.outputs\.has_reports == 'true'/,
    );
    assert.match(workflow, /git show "\$TRUSTED_BASE:scripts\/\$f"/);
    assert.match(
      workflow,
      /node --experimental-strip-types --no-warnings[\s\S]*?feedback-fix-proof\.ts"/,
    );
  });

  // oracle-change: deleted duplicate feedback-fix-proof.yml workflow; ci.yml Lint & format contract test above remains authoritative
  // oracle-change(packages/dispatch/src/server/plugins/integrations.spec.ts): pruned zero-value pure-mock plugin spec that only asserted static prompt substrings
  // oracle-change(packages/dispatch/src/server/plugins/agent-chat.spec.ts): pruned zero-value pure-mock plugin spec duplicated by advertised-tool-annotations and workspace-app-action-auth specs
  it("passes when every report's proof holds on re-run", () => {
    const r = gate(
      `## Reports\n- https://app.slack.com/a\n${proven("node --test app.test.mjs")}`,
    );
    assert.equal(r.status, 0, r.stdout + r.stderr);
  });

  it("fails a report with no proof line", () => {
    const r = gate("## Reports\n- https://app.slack.com/a\n");
    assert.equal(r.status, 1);
    assert.match(r.stdout, /NO PROOF: https:\/\/app.slack.com\/a/);
  });

  it("labels visual-only evidence as requiring human validation", () => {
    const r = gate(
      [
        "## Reports",
        "- https://app.slack.com/a",
        "  visual: https://example.com/before.png https://example.com/after.png",
      ].join("\n"),
    );
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /HUMAN VALIDATION REQUIRED BEFORE MERGE/);
    assert.match(r.stdout, /0 reports machine-proven; 1 require human/);
    assert.doesNotMatch(r.stdout, /all 1 reports machine-proven/);
  });

  it("fails a pasted proof that does not hold", () => {
    const r = gate(
      `## Reports\n- https://app.slack.com/a\n${proven("node --test always.test.mjs")}`,
    );
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /also passes without the fix/);
  });

  it("does not execute an inline command supplied in the PR body", () => {
    const marker = join(repo, "proof-ran");
    const r = gate(
      `## Reports\n- https://app.slack.com/a\n${proven(`node -e require('fs').writeFileSync('${marker}','yes')`)}`,
    );
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.match(r.stderr, /unsupported proof command/);
    assert.equal(existsSync(marker), false);
  });

  it("does not execute an untracked test supplied in the PR body", () => {
    const marker = join(repo, "untracked-proof-ran");
    writeFileSync(
      join(repo, "untracked.test.mjs"),
      `import { writeFileSync } from "node:fs"; writeFileSync(${JSON.stringify(marker)}, "yes");\n`,
    );
    const r = gate(
      `## Reports\n- https://app.slack.com/a\n${proven("node --test untracked.test.mjs")}`,
    );
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.match(r.stderr, /must be tracked inside its repository workspace/);
    assert.equal(existsSync(marker), false);
  });

  it("fails a proof whose commit is not on this branch", () => {
    const r = gate(
      `## Reports\n- https://app.slack.com/a\n${proven("node --test app.test.mjs").replace(fix, base)}`,
    );
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /NOT IN THIS PR/);
  });

  it("tells the workflow whether to install and re-run", () => {
    const has = (body: string) =>
      spawnSync(process.execPath, [SCRIPT, "--has-reports"], {
        cwd: repo,
        encoding: "utf8",
        env: { ...process.env, PR_BODY: body },
      }).stdout.trim();
    assert.equal(
      has("##\treports\n- https://app.slack.com/a"),
      "has_reports=true",
    );
    assert.equal(
      has("   ## Reports\n- https://app.slack.com/a"),
      "has_reports=true",
    );
    assert.equal(has("see # Reports below"), "has_reports=false");
  });

  it("cannot run on a Reports section with no links", () => {
    assert.equal(gate("## Reports\nnone\n").status, 2);
  });

  it("passes a test-only PR whose reports have no proof", () => {
    const r = gate(
      "## Reports\n- https://app.slack.com/a\n  fix-proof: test-only\n- https://app.slack.com/b\n  fix-proof: test-only\n",
      fix,
    );
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(
      r.stdout,
      /test-only or docs-only PR \(2 changed files[^)]*\); 2 reports need no fix proof/,
    );
  });

  it("still requires proof for a report not marked test-only on a test-only diff", () => {
    const r = gate(
      "## Reports\n- https://app.slack.com/a\n  fix-proof: test-only\n- https://app.slack.com/b\n",
      fix,
    );
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /NO PROOF: https:\/\/app.slack.com\/b/);
    assert.doesNotMatch(r.stdout, /NO PROOF: https:\/\/app.slack.com\/a/);
  });

  it("still requires proof when a test-only claim sits on a source change", () => {
    const r = gate(
      "## Reports\n- https://app.slack.com/a\n  fix-proof: test-only\n",
    );
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /NO PROOF: https:\/\/app.slack.com\/a/);
  });

  it("passes a docs-only PR whose reports say so", () => {
    git("checkout", "-q", "docs-only");
    try {
      const r = gate(
        "## Reports\n- https://github.com/o/r/issues/1\n  fix-proof: docs-only\n\nhttps://beta.agent-workspace.builder.io/fleet/inbox/3349\n",
        testOnly,
      );
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.match(
        r.stdout,
        /docs-only PR \(2 changed files[^)]*\); 1 reports need no fix proof/,
      );
    } finally {
      git("checkout", "-q", "main");
    }
  });

  it("still requires proof when a docs-only claim sits on a source change", () => {
    const r = gate(
      "## Reports\n- https://app.slack.com/a\n  fix-proof: docs-only\n",
    );
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /NO PROOF: https:\/\/app.slack.com\/a/);
  });

  it("does not ask for proof of the Fleet problem link", () => {
    const r = gate(
      [
        "## Reports",
        "- https://app.slack.com/a",
        proven("node --test app.test.mjs"),
        "",
        "https://beta.agent-workspace.builder.io/fleet/inbox/7221",
      ].join("\n"),
    );
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.doesNotMatch(r.stdout, /NO PROOF/);
    assert.match(r.stdout, /all 1 reports machine-proven/);
  });

  it("cannot run when the Reports section holds only a Fleet problem link", () => {
    const r = gate(
      "## Reports\nhttps://beta.agent-workspace.builder.io/fleet/inbox/7221\n",
    );
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.match(r.stderr, /lists no report links \(Fleet problem links/);
  });

  it("has nothing to check without a Reports section", () => {
    assert.equal(gate("## Summary\nhi\n").status, 0);
  });
});

describe("bindMergeBase", () => {
  const dir = mkdtempSync(join(tmpdir(), "feedback-fix-proof-merge-"));
  after(() => rmSync(dir, { recursive: true, force: true }));
  const g = (...args: string[]) =>
    spawnSync("git", args, { cwd: dir, encoding: "utf8" }).stdout.trim();
  g("init", "-q", "-b", "main");
  g("config", "user.email", "t@example.com");
  g("config", "user.name", "t");
  writeFileSync(join(dir, "a.txt"), "a\n");
  g("add", "-A");
  g("commit", "-qm", "first");
  const firstParent = g("rev-parse", "HEAD");
  g("checkout", "-q", "-b", "pr");
  writeFileSync(join(dir, "a.test.ts"), "");
  g("add", "-A");
  g("commit", "-qm", "pr");
  const prHead = g("rev-parse", "HEAD");
  g("checkout", "-q", "main");
  g("merge", "-q", "--no-ff", "-m", "merge ref", "pr");
  // The base branch moves after the pull request event, so the event's base
  // sha is not the merge commit's first parent.
  g("checkout", "-q", "-b", "later", firstParent);
  writeFileSync(join(dir, "prod.txt"), "x\n");
  g("add", "-A");
  g("commit", "-qm", "later");
  const staleBase = g("rev-parse", "HEAD");
  g("checkout", "-q", "main");

  it("binds to the merge commit's real first parent", () => {
    assert.deepEqual(bindMergeBase(prHead, staleBase, dir), {
      ok: true,
      base: firstParent,
    });
  });

  it("keeps the given base when HEAD is the PR head", () => {
    g("checkout", "-q", "pr");
    assert.deepEqual(bindMergeBase(prHead, staleBase, dir), {
      ok: true,
      base: staleBase,
    });
    g("checkout", "-q", "main");
  });

  it("fails closed when HEAD is not this PR head or a merge of it", () => {
    const result = bindMergeBase(staleBase, firstParent, dir);
    assert.equal(result.ok, false);
  });
});
