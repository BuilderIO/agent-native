import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";

import { parse } from "yaml";

import {
  DEFAULT_NPM_AVAILABILITY_TIMEOUT_MS,
  NPM_PUBLISH_PACKAGE_NAMES,
  installDependencyNames,
  isAlreadyPublished,
  isAlreadyStaged,
  isTransientRegistryError,
  planDistTagMove,
  promoteDistTags,
  publishNotFoundCause,
  publishNotFoundHint,
  supportsTrustedDistTag,
  waitForEach,
} from "./changeset-publish-sequential.ts";
import {
  raiseReleasedCorePeerFloors,
  readPackageVersions,
  stableChangesetConfig,
  withStableChangesetConfig,
} from "./changeset-version-stable.ts";
import { packagesCoveredBy } from "./check-changeset.mjs";
import { parseReleasePullRequestPackageFiles } from "./list-release-pr-package-files.ts";
import {
  RELEASE_COORDINATOR_STEP_NAME,
  assertReleaseCoordinatorPrepareStepActive,
  selectActiveReleaseCoordinator,
} from "./release-coordinator.ts";
import {
  isMajorVersionPromotion,
  packageManifestVersion,
  packageManifestVersionChange,
} from "./release-package-version-policy.ts";
import {
  COORDINATED_RELEASE_CHECK_TIMEOUT_MS,
  DEFAULT_REQUIRED_CHECK_TIMEOUT_MS,
  evaluateExactReleaseHead,
  evaluateRequiredChecks,
  requiredCheckTimeoutForEvent,
  requiredContextsFromRules,
  waitForRequiredChecks,
} from "./release-required-checks.ts";
import {
  assertCompletePullRequestFiles,
  assertCommunityQrFilePinsSynced,
  decodeGitHubContentResponse,
  gitBlobSha,
  parseCompletePullRequestFiles,
} from "./verify-community-qr-release-pin.ts";
import {
  assertReleaseOnlyPullRequestFiles,
  extractPullRequestFileNames,
} from "./verify-release-package-files.ts";

type Workflow = Record<string, unknown>;

const changesetsRequire = createRequire(
  createRequire(import.meta.url).resolve("@changesets/cli"),
);
const semver = changesetsRequire("semver") as {
  inc: (version: string, release: ReleaseBump) => string | null;
  satisfies: (version: string, range: string) => boolean;
  gte: (version: string, other: string) => boolean;
  minVersion: (range: string) => {
    major: number;
    minor: number;
    patch: number;
    version: string;
  } | null;
};

const parseChangeset = (
  changesetsRequire("@changesets/parse") as {
    default: (contents: string) => {
      releases: { name: string; type: ReleaseBump | "none" }[];
    };
  }
).default;

const RELEASE_BUMPS = ["patch", "minor", "major"] as const;
type ReleaseBump = (typeof RELEASE_BUMPS)[number];

/** The largest bump pending changesets give any package in `group`. */
function pendingFixedGroupBump(group: readonly string[]): ReleaseBump {
  let largest: ReleaseBump = "patch";
  for (const file of readdirSync(".changeset")) {
    if (!file.endsWith(".md") || file === "README.md") continue;
    const { releases } = parseChangeset(
      readFileSync(path.join(".changeset", file), "utf8"),
    );
    for (const { name, type } of releases) {
      if (type === "none" || !group.includes(name)) continue;
      if (RELEASE_BUMPS.indexOf(type) > RELEASE_BUMPS.indexOf(largest)) {
        largest = type;
      }
    }
  }
  return largest;
}

const workflow = parse(
  readFileSync(".github/workflows/auto-publish.yml", "utf8"),
) as Workflow;
const publisherSource = readFileSync(
  "scripts/changeset-publish-sequential.ts",
  "utf8",
);
const releasePhaseWorkflowSource = readFileSync(
  ".github/workflows/release-everything-phase.yml",
  "utf8",
);
const ciLintJob = (
  parse(readFileSync(".github/workflows/ci.yml", "utf8")) as {
    jobs: Record<string, { name: string; steps: Workflow[] }>;
  }
).jobs.lint;
const trigger = workflow.on as Workflow;
const dispatch = trigger.workflow_dispatch as Workflow;
const inputs = dispatch.inputs as Workflow;
const jobs = workflow.jobs as Workflow;
const autoMergeWorkflow = parse(
  readFileSync(".github/workflows/auto-merge-version-packages.yml", "utf8"),
) as Workflow;

describe("npm package release workflow", () => {
  it("waits for every active main ruleset check before auto-merging a release PR", async () => {
    const required = ["Build", "Fast tests", "Lint & format"];
    const contexts = requiredContextsFromRules([
      {
        type: "required_status_checks",
        parameters: {
          required_status_checks: required.map((context) => ({
            context,
            integration_id: null,
          })),
        },
      },
      {
        type: "required_status_checks",
        parameters: {
          required_status_checks: [{ context: "Build", integration_id: null }],
        },
      },
    ]);
    assert.deepEqual(contexts, required);
    assert.deepEqual(evaluateRequiredChecks(required, []), {
      status: "pending",
      missing: required,
      pending: [],
    });
    assert.deepEqual(
      evaluateRequiredChecks(required, [
        { name: "Build", bucket: "pass" },
        { name: "Fast tests", bucket: "pass" },
      ]),
      {
        status: "pending",
        missing: ["Lint & format"],
        pending: [],
      },
    );

    let now = 0;
    let reads = 0;
    await waitForRequiredChecks({
      readRequiredContexts: async () => required,
      readStatuses: async () => {
        reads += 1;
        if (reads === 1) return [];
        if (reads === 2) {
          return [
            { name: "Build", bucket: "pass" },
            { name: "Fast tests", bucket: "pass" },
          ];
        }
        return required.map((name) => ({ name, bucket: "pass" }));
      },
      sleep: async (ms) => {
        now += ms;
      },
      now: () => now,
      timeoutMs: 60_000,
      intervalMs: 15_000,
    });
    assert.equal(reads, 3);
    assert.deepEqual(
      evaluateRequiredChecks(
        required,
        required.map((name) => ({ name, bucket: "pass" })),
      ),
      { status: "passed" },
    );
  });

  it("fails closed when required checks fail, remain partial, or are unconfigured", async () => {
    const required = ["Build", "Fast tests"];
    assert.deepEqual(
      evaluateRequiredChecks(required, [
        { name: "Build", bucket: "fail" },
        { name: "Fast tests", bucket: "pending" },
      ]),
      {
        status: "failed",
        reason: "Required release PR checks are not green: Build.",
      },
    );
    assert.throws(
      () => requiredContextsFromRules([]),
      /No required status checks are configured for main/,
    );
    assert.throws(
      () =>
        requiredContextsFromRules([
          {
            type: "required_status_checks",
            parameters: {
              required_status_checks: [{ context: " ", integration_id: null }],
            },
          },
        ]),
      /without a context name/,
    );
    assert.throws(
      () =>
        requiredContextsFromRules([
          {
            type: "required_status_checks",
            parameters: {
              required_status_checks: [
                { context: "Build", integration_id: 15368 },
              ],
            },
          },
        ]),
      /bound to GitHub App 15368.*cannot verify check provenance/,
    );
    assert.deepEqual(
      requiredContextsFromRules([
        {
          type: "required_status_checks",
          parameters: {
            required_status_checks: [{ context: "Build" }],
          },
        },
      ]),
      ["Build"],
    );

    let now = 0;
    await assert.rejects(
      waitForRequiredChecks({
        readRequiredContexts: async () => required,
        readStatuses: async () => [{ name: "Build", bucket: "pass" }],
        sleep: async (ms) => {
          now += ms;
        },
        now: () => now,
        timeoutMs: 30_000,
        intervalMs: 15_000,
      }),
      /Timed out waiting for required release PR checks: Fast tests \(not reported\)/,
    );
  });

  it("caps delayed required-check polling at the coordinator merge window", async () => {
    assert.match(
      releasePhaseWorkflowSource,
      /const deadline = phaseDeadline\(210 \* 60_000\);/,
    );
    assert.equal(
      requiredCheckTimeoutForEvent("pull_request"),
      COORDINATED_RELEASE_CHECK_TIMEOUT_MS,
    );
    assert.equal(COORDINATED_RELEASE_CHECK_TIMEOUT_MS, 210 * 60_000);
    let now = 0;
    await assert.rejects(
      waitForRequiredChecks({
        readRequiredContexts: async () => ["Build"],
        readStatuses: async () => [],
        sleep: async (ms) => {
          now += ms;
        },
        now: () => now,
        timeoutMs: requiredCheckTimeoutForEvent("pull_request"),
        intervalMs: 60 * 60_000,
      }),
      /Timed out waiting for required release PR checks: Build \(not reported\)/,
    );
    assert.equal(now, COORDINATED_RELEASE_CHECK_TIMEOUT_MS);
    assert.equal(
      requiredCheckTimeoutForEvent("workflow_dispatch"),
      DEFAULT_REQUIRED_CHECK_TIMEOUT_MS,
    );
    assert.equal(DEFAULT_REQUIRED_CHECK_TIMEOUT_MS, 240 * 60_000);
  });

  it("stops polling when the matching release coordinator ends", async () => {
    let now = 0;
    let coordinatorReads = 0;
    let statusReads = 0;
    await assert.rejects(
      waitForRequiredChecks({
        readRequiredContexts: async () => ["Build"],
        readStatuses: async () => {
          statusReads += 1;
          return [];
        },
        verifyCoordinator: async (expectedRunId) => {
          coordinatorReads += 1;
          if (coordinatorReads === 1) {
            assert.equal(expectedRunId, undefined);
            return 123;
          }
          assert.equal(expectedRunId, 123);
          throw new Error("Release everything coordinator run 123 ended.");
        },
        coordinatorCheckIntervalMs: 30_000,
        intervalMs: 15_000,
        sleep: async (ms) => {
          now += ms;
        },
        now: () => now,
      }),
      /Release everything coordinator run 123 ended/,
    );
    assert.equal(coordinatorReads, 2);
    assert.equal(statusReads, 2);
  });

  it("matches one in-progress coordinator to the release PR update", () => {
    const run = {
      id: 123,
      event: "schedule",
      head_branch: "main",
      run_started_at: "2026-10-23T10:00:00Z",
      status: "in_progress",
    };
    const pages = [{ workflow_runs: [run] }];
    assert.equal(
      selectActiveReleaseCoordinator(pages, "2026-10-23T10:01:00Z"),
      123,
    );
    assert.equal(
      selectActiveReleaseCoordinator(pages, "2026-10-23T10:01:00Z", 123),
      123,
    );
    assert.throws(
      () => selectActiveReleaseCoordinator(pages, "2026-10-23T09:58:00Z"),
      /does not match the release PR update/,
    );
    assert.throws(
      () =>
        selectActiveReleaseCoordinator(
          [{ workflow_runs: [run] }, { workflow_runs: [{ ...run, id: 124 }] }],
          "2026-10-23T10:01:00Z",
        ),
      /Expected one active Release everything coordinator/,
    );
    assert.throws(
      () =>
        selectActiveReleaseCoordinator(
          [{ workflow_runs: [] }],
          "2026-10-23T10:01:00Z",
        ),
      /returned 0/,
    );
  });

  it("requires the release coordinator prepare phase to remain active", () => {
    const activePreparePages = [
      {
        jobs: [
          {
            name: "Run the prepare release phase",
            status: "in_progress",
            steps: [
              {
                name: RELEASE_COORDINATOR_STEP_NAME,
                status: "in_progress",
                conclusion: null,
              },
            ],
          },
        ],
      },
    ];
    assert.doesNotThrow(() =>
      assertReleaseCoordinatorPrepareStepActive(activePreparePages, 123),
    );
    assert.doesNotThrow(() =>
      assertReleaseCoordinatorPrepareStepActive(
        [
          {
            jobs: [
              {
                name: "Run the prepare release phase",
                status: "in_progress",
                steps: [],
              },
            ],
          },
        ],
        123,
      ),
    );
    assert.throws(
      () =>
        assertReleaseCoordinatorPrepareStepActive(
          [
            {
              jobs: [
                {
                  name: "Run the prepare release phase",
                  status: "queued",
                  steps: [],
                },
              ],
            },
          ],
          123,
        ),
      /Expected one active prepare release step/,
    );
    const preparePhaseJob = {
      name: "Run the prepare release phase",
      status: "completed",
      conclusion: "success",
      steps: [
        {
          name: RELEASE_COORDINATOR_STEP_NAME,
          status: "completed",
          conclusion: "success",
        },
      ],
    };
    const postMergePhaseJob = {
      name: "Run the post-merge release phase",
      status: "in_progress",
      steps: [
        {
          name: RELEASE_COORDINATOR_STEP_NAME,
          status: "in_progress",
          conclusion: null,
        },
      ],
    };
    const sequentialPhasePages = [
      { jobs: [preparePhaseJob, postMergePhaseJob] },
    ];
    assert.doesNotThrow(() =>
      assertReleaseCoordinatorPrepareStepActive(
        [
          {
            jobs: [
              {
                name: "Run the prepare release phase",
                status: "in_progress",
                steps: [
                  {
                    name: RELEASE_COORDINATOR_STEP_NAME,
                    status: "in_progress",
                    conclusion: null,
                  },
                ],
              },
            ],
          },
        ],
        123,
      ),
    );
    assert.doesNotThrow(() =>
      assertReleaseCoordinatorPrepareStepActive(
        [
          {
            jobs: [
              {
                name: "Run the prepare release phase",
                status: "in_progress",
                steps: [],
              },
              {
                ...postMergePhaseJob,
                status: "queued",
                steps: [],
              },
            ],
          },
        ],
        123,
      ),
    );
    assert.throws(
      () =>
        assertReleaseCoordinatorPrepareStepActive(sequentialPhasePages, 123),
      /no longer performing the prepare release step/,
    );
    assert.throws(
      () =>
        assertReleaseCoordinatorPrepareStepActive(
          [
            {
              jobs: [
                preparePhaseJob,
                { ...postMergePhaseJob, status: "queued", steps: [] },
              ],
            },
          ],
          123,
        ),
      /no longer performing the prepare release step/,
    );
    for (const conclusion of ["failure", "cancelled"]) {
      assert.throws(
        () =>
          assertReleaseCoordinatorPrepareStepActive(
            [
              {
                jobs: [
                  preparePhaseJob,
                  {
                    ...postMergePhaseJob,
                    steps: [
                      {
                        name: RELEASE_COORDINATOR_STEP_NAME,
                        status: "completed",
                        conclusion,
                      },
                    ],
                  },
                ],
              },
            ],
            123,
          ),
        /no longer performing the prepare release step/,
      );
    }
    assert.throws(
      () =>
        assertReleaseCoordinatorPrepareStepActive(
          [
            {
              jobs: [postMergePhaseJob, postMergePhaseJob],
            },
          ],
          123,
        ),
      /not in the prepare release phase/,
    );
    assert.throws(
      () =>
        assertReleaseCoordinatorPrepareStepActive(
          [
            {
              jobs: [
                {
                  name: "Release packages, desktop apps, and production sites",
                  status: "in_progress",
                  steps: [
                    {
                      name: RELEASE_COORDINATOR_STEP_NAME,
                      status: "completed",
                      conclusion: "failure",
                    },
                  ],
                },
              ],
            },
          ],
          123,
        ),
      /not in the prepare release phase/,
    );
    for (const conclusion of ["failure", "cancelled"]) {
      assert.throws(
        () =>
          assertReleaseCoordinatorPrepareStepActive(
            [
              {
                jobs: [
                  {
                    name: "Run the prepare release phase",
                    status: "in_progress",
                    steps: [
                      {
                        name: RELEASE_COORDINATOR_STEP_NAME,
                        status: "completed",
                        conclusion,
                      },
                    ],
                  },
                ],
              },
            ],
            123,
          ),
        /no longer performing the prepare release step/,
      );
    }
    assert.throws(
      () => assertReleaseCoordinatorPrepareStepActive([{ jobs: [] }], 123),
      /Expected one active prepare release step/,
    );
  });

  it("does not miss a required check on a later main rules page", () => {
    const tempRoot = mkdtempSync(path.join(tmpdir(), "release-checks-"));
    const binDirectory = path.join(tempRoot, "bin");
    const ghPath = path.join(binDirectory, "gh");
    mkdirSync(binDirectory);
    writeFileSync(
      ghPath,
      `#!/bin/sh
set -eu
case "$1" in
  api)
    case " $* " in
      *" --paginate --slurp "*)
        printf '%s\\n' '[[{"type":"required_status_checks","parameters":{"required_status_checks":[{"context":"Build","integration_id":null}]}}],[{"type":"required_status_checks","parameters":{"required_status_checks":[{"context":"Fast tests","integration_id":null}]}}]]'
        ;;
      *)
        printf '%s\\n' '[{"type":"required_status_checks","parameters":{"required_status_checks":[{"context":"Build","integration_id":null}]}}]'
        ;;
    esac
    ;;
  pr)
    printf '%s\\n' '[{"name":"Build","bucket":"pass"},{"name":"Fast tests","bucket":"fail"}]'
    ;;
  *)
    exit 1
    ;;
esac
`,
    );
    chmodSync(ghPath, 0o755);

    try {
      assert.throws(
        () =>
          execFileSync(
            process.execPath,
            [
              "--experimental-strip-types",
              path.resolve("scripts/release-required-checks.ts"),
              "verify",
              "8102",
              "BuilderIO/agent-native",
            ],
            {
              cwd: process.cwd(),
              env: {
                ...process.env,
                PATH: `${binDirectory}${path.delimiter}${process.env.PATH ?? ""}`,
              },
            },
          ),
        (error: unknown) => {
          const commandError = error as { status?: number; stderr?: Buffer };
          assert.equal(commandError.status, 1);
          assert.match(String(commandError.stderr), /Fast tests/);
          return true;
        },
      );
    } finally {
      rmSync(tempRoot, { recursive: true, force: true });
    }
  });

  it("treats an unreported required-check set as pending", () => {
    const tempRoot = mkdtempSync(path.join(tmpdir(), "release-checks-empty-"));
    const binDirectory = path.join(tempRoot, "bin");
    const callsPath = path.join(tempRoot, "gh-status-calls.txt");
    const ghPath = path.join(binDirectory, "gh");
    mkdirSync(binDirectory);
    writeFileSync(
      ghPath,
      `#!/bin/sh
case "$1" in
  api)
    printf '%s\\n' '[[{"type":"required_status_checks","parameters":{"required_status_checks":[{"context":"Build","integration_id":null}]}}]]'
    ;;
  pr)
    calls=0
    if [ -f "$GH_CALLS_FILE" ]; then calls=$(cat "$GH_CALLS_FILE"); fi
    calls=$((calls + 1))
    printf '%s' "$calls" > "$GH_CALLS_FILE"
    if [ "$calls" -eq 1 ]; then
      printf '%s\\n' "gh: no required checks reported on the 'main' branch" >&2
      exit 1
    fi
    printf '%s' '[{"name":"Build","bucket":"fail"}]'
    ;;
  *) exit 1 ;;
esac
`,
    );
    chmodSync(ghPath, 0o755);

    try {
      assert.throws(
        () =>
          execFileSync(
            process.execPath,
            [
              "--experimental-strip-types",
              path.resolve("scripts/release-required-checks.ts"),
              "verify",
              "8102",
              "BuilderIO/agent-native",
            ],
            {
              cwd: process.cwd(),
              env: {
                ...process.env,
                PATH: `${binDirectory}${path.delimiter}${process.env.PATH ?? ""}`,
                GH_CALLS_FILE: callsPath,
              },
            },
          ),
        (error: unknown) => {
          const commandError = error as { status?: number; stderr?: Buffer };
          assert.equal(commandError.status, 1);
          assert.match(
            String(commandError.stderr),
            /Required release PR checks are missing or pending: Build/,
          );
          return true;
        },
      );
      assert.equal(readFileSync(callsPath, "utf8"), "1");
    } finally {
      rmSync(tempRoot, { recursive: true, force: true });
    }
  });

  it("waits only while the matching coordinator prepare phase is active", () => {
    const tempRoot = mkdtempSync(
      path.join(tmpdir(), "release-coordinator-wait-"),
    );
    const binDirectory = path.join(tempRoot, "bin");
    const callsPath = path.join(tempRoot, "gh-calls.txt");
    const ghPath = path.join(binDirectory, "gh");
    mkdirSync(binDirectory);
    writeFileSync(
      ghPath,
      `#!/bin/sh
printf '%s|%s\\n' "$GH_TOKEN" "$*" >> "$GH_CALLS_FILE"
case " $* " in
  *" repos/BuilderIO/agent-native/actions/workflows/release-everything.yml/runs?branch=main&status=in_progress&per_page=100 "*) printf '%s' "$GH_RUN_PAGES" ;;
  *" repos/BuilderIO/agent-native/actions/runs/123/jobs?per_page=100 "*) printf '%s' "$GH_JOB_PAGES" ;;
  *" repos/BuilderIO/agent-native/rules/branches/main "*) printf '%s' "$GH_RULE_PAGES" ;;
  *" pr checks 8102 --repo BuilderIO/agent-native --required --json name,bucket "*) printf '%s' '[{"name":"Build","bucket":"pass"}]' ;;
  *) printf '%s\\n' 'unexpected gh arguments' >&2; exit 1 ;;
esac
`,
    );
    chmodSync(ghPath, 0o755);

    const run = {
      id: 123,
      event: "schedule",
      head_branch: "main",
      run_started_at: "2026-10-23T10:00:00Z",
      status: "in_progress",
    };
    const jobs = [
      {
        name: "Run the prepare release phase",
        status: "in_progress",
        steps: [
          {
            name: RELEASE_COORDINATOR_STEP_NAME,
            status: "in_progress",
            conclusion: null,
          },
        ],
      },
    ];
    const env = {
      ...process.env,
      PATH: `${binDirectory}${path.delimiter}${process.env.PATH ?? ""}`,
      GH_TOKEN: "workflow-token",
      GH_ACTIONS_TOKEN: "actions-read-token",
      GH_CALLS_FILE: callsPath,
      GH_RUN_PAGES: JSON.stringify([{ workflow_runs: [run] }]),
      GH_JOB_PAGES: JSON.stringify([{ jobs }]),
      GH_RULE_PAGES: JSON.stringify([
        [
          {
            type: "required_status_checks",
            parameters: {
              required_status_checks: [
                { context: "Build", integration_id: null },
              ],
            },
          },
        ],
      ]),
      PR_NUMBER: "8102",
      REPO: "BuilderIO/agent-native",
      RELEASE_EVENT_NAME: "pull_request",
      PR_UPDATED_AT: "2026-10-23T10:01:00Z",
      EXPECTED_COORDINATOR_RUN_ID: "",
    };
    const runWait = () =>
      execFileSync(
        process.execPath,
        [
          "--experimental-strip-types",
          path.resolve("scripts/release-required-checks.ts"),
          "wait",
          "8102",
          "BuilderIO/agent-native",
        ],
        { cwd: process.cwd(), encoding: "utf8", env },
      );

    try {
      assert.equal(runWait(), "123\n");
      assert.deepEqual(readFileSync(callsPath, "utf8").trim().split("\n"), [
        "actions-read-token|api --paginate --slurp repos/BuilderIO/agent-native/actions/workflows/release-everything.yml/runs?branch=main&status=in_progress&per_page=100",
        "actions-read-token|api --paginate --slurp repos/BuilderIO/agent-native/actions/runs/123/jobs?per_page=100",
        "workflow-token|api --paginate --slurp repos/BuilderIO/agent-native/rules/branches/main",
        "workflow-token|pr checks 8102 --repo BuilderIO/agent-native --required --json name,bucket",
      ]);

      writeFileSync(callsPath, "");
      env.GH_JOB_PAGES = JSON.stringify([
        {
          jobs: [
            {
              name: "Prepare and merge the stable package release",
              status: "completed",
              conclusion: "success",
              steps: [
                {
                  name: RELEASE_COORDINATOR_STEP_NAME,
                  status: "completed",
                  conclusion: "success",
                },
              ],
            },
            {
              name: "Publish and deploy the merged stable release",
              status: "in_progress",
              steps: [
                {
                  name: RELEASE_COORDINATOR_STEP_NAME,
                  status: "in_progress",
                  conclusion: null,
                },
              ],
            },
          ],
        },
      ]);
      env.RELEASE_EVENT_NAME = "pull_request";
      env.EXPECTED_COORDINATOR_RUN_ID = "123";
      assert.throws(
        () =>
          execFileSync(
            process.execPath,
            [
              "--experimental-strip-types",
              path.resolve("scripts/release-required-checks.ts"),
              "verify",
              "8102",
              "BuilderIO/agent-native",
            ],
            { cwd: process.cwd(), encoding: "utf8", env },
          ),
        (error: unknown) => {
          const commandError = error as { status?: number; stderr?: Buffer };
          assert.equal(commandError.status, 1);
          assert.match(
            String(commandError.stderr),
            /no longer performing the prepare release step/,
          );
          return true;
        },
      );
      assert.deepEqual(readFileSync(callsPath, "utf8").trim().split("\n"), [
        "actions-read-token|api --paginate --slurp repos/BuilderIO/agent-native/actions/workflows/release-everything.yml/runs?branch=main&status=in_progress&per_page=100",
        "actions-read-token|api --paginate --slurp repos/BuilderIO/agent-native/actions/runs/123/jobs?per_page=100",
      ]);

      writeFileSync(callsPath, "");
      env.RELEASE_EVENT_NAME = "workflow_dispatch";
      delete (env as { PR_UPDATED_AT?: string }).PR_UPDATED_AT;
      assert.equal(runWait(), "");
      assert.deepEqual(readFileSync(callsPath, "utf8").trim().split("\n"), [
        "workflow-token|api --paginate --slurp repos/BuilderIO/agent-native/rules/branches/main",
        "workflow-token|pr checks 8102 --repo BuilderIO/agent-native --required --json name,bucket",
      ]);
    } finally {
      rmSync(tempRoot, { recursive: true, force: true });
    }
  });

  it("retries transient GitHub command failures while reading rules and checks", async () => {
    const required = ["Build"];
    const commandFailure = () =>
      Object.assign(new Error("GitHub request failed"), {
        status: 1,
        stderr: "HTTP 503",
      });
    const delays: number[] = [];
    let contextReads = 0;
    let statusReads = 0;

    await waitForRequiredChecks({
      readRequiredContexts: async () => {
        contextReads += 1;
        if (contextReads === 1) throw commandFailure();
        return required;
      },
      readStatuses: async () => {
        statusReads += 1;
        if (statusReads === 1) throw commandFailure();
        return [{ name: "Build", bucket: "pass" }];
      },
      sleep: async (ms) => {
        delays.push(ms);
      },
      readRetryDelaysMs: [5, 10],
    });

    assert.equal(contextReads, 2);
    assert.equal(statusReads, 2);
    assert.deepEqual(delays, [5, 5]);
  });

  it("fails with the GitHub error after bounded retries are exhausted", async () => {
    const commandFailure = () =>
      Object.assign(new Error("GitHub request failed"), {
        status: 1,
        stderr: "HTTP 503",
      });
    let reads = 0;
    let now = 0;

    await assert.rejects(
      waitForRequiredChecks({
        readRequiredContexts: async () => ["Build"],
        readStatuses: async () => {
          reads += 1;
          throw commandFailure();
        },
        sleep: async (ms) => {
          now += ms;
        },
        now: () => now,
        readRetryDelaysMs: [1, 2],
      }),
      /Reading required release PR check results failed after 3 attempts: HTTP 503/,
    );
    assert.equal(reads, 3);
    assert.equal(now, 3);
  });

  it("allows a modified private app manifest without a package version", () => {
    assert.equal(
      packageManifestVersionChange(
        "templates/community/qr/package.json",
        "modified",
        { version: null },
        { version: null },
      ),
      null,
    );
  });

  it("distinguishes an omitted package version from an invalid null version", () => {
    assert.deepEqual(packageManifestVersion({ name: "qr" }), {
      version: null,
    });
    assert.throws(
      () => packageManifestVersion({ name: "qr", version: null }),
      /invalid package version/,
    );
  });

  it("still rejects missing manifests and version fields that appear or disappear", () => {
    for (const [before, after] of [
      [{ version: null }, { version: "1.0.0" }],
      [{ version: "1.0.0" }, { version: null }],
    ]) {
      assert.throws(
        () =>
          packageManifestVersionChange(
            "templates/community/qr/package.json",
            "modified",
            before,
            after,
          ),
        /Could not verify package manifest versions/,
      );
    }
    assert.throws(
      () =>
        packageManifestVersionChange(
          "packages/core/package.json",
          "modified",
          { version: "0.216.0" },
          null,
        ),
      /Could not verify package manifest versions/,
    );
  });

  it("does not allow adding or removing a versionless package manifest", () => {
    assert.throws(
      () =>
        packageManifestVersionChange(
          "templates/community/qr/package.json",
          "added",
          null,
          { version: null },
        ),
      /Could not verify added package manifest/,
    );
    assert.throws(
      () =>
        packageManifestVersionChange(
          "templates/community/qr/package.json",
          "removed",
          { version: null },
          null,
        ),
      /Could not verify removed package manifest/,
    );
  });

  it("keeps the major-promotion check for versioned package manifests", () => {
    assert.equal(isMajorVersionPromotion("0.216.0", "1.0.0"), true);
    assert.equal(isMajorVersionPromotion("0.216.0", "0.217.0"), false);
  });

  it("offers an explicit stable bump with patch as the default", () => {
    assert.deepEqual(inputs.releaseType, {
      description: "Stable release bump for all public npm packages",
      required: true,
      type: "choice",
      options: ["patch", "minor", "major"],
      default: "patch",
    });
  });

  it("publishes nightly snapshots, never beta snapshots or tags", () => {
    const nightly = jobs["publish-nightly"] as Workflow;
    const source = JSON.stringify(nightly);
    const publishStep = (nightly.steps as Workflow[]).find(
      (step) => step.name === "Publish nightly packages sequentially",
    );
    assert(publishStep);

    assert.match(String(nightly.if), /github\.event_name == 'schedule'/);
    assert.doesNotMatch(String(nightly.if), /github\.event_name == 'push'/);
    assert.deepEqual(nightly.needs, ["detect-nightly-changes"]);
    assert.match(
      String(nightly.if),
      /needs\.detect-nightly-changes\.outputs\.changed == 'true'/,
    );
    assert.doesNotMatch(
      String(nightly.if),
      /contains\(github\.event\.head_commit\.message/,
    );
    assert.match(source, /--snapshot nightly/);
    assert.equal(
      (publishStep.env as Workflow).AGENT_NATIVE_NPM_DIST_TAG,
      "nightly",
    );
    assert.doesNotMatch(source, /--snapshot beta/);
    assert.doesNotMatch(source, /AGENT_NATIVE_NPM_DIST_TAG: beta/);
  });

  it("builds snapshot packages through the serialized prerender helper before publishing", () => {
    for (const jobName of ["publish-nightly", "publish-dev-snapshot"]) {
      const steps = (jobs[jobName] as Workflow).steps as Workflow[];
      const buildIndex = steps.findIndex(
        (step) => step.name === "Build all packages",
      );
      const publishIndex = steps.findIndex((step) =>
        /changeset-publish-sequential\.ts/.test(String(step.run)),
      );
      assert.ok(buildIndex >= 0, `${jobName} has a package build step`);
      assert.ok(publishIndex >= 0, `${jobName} has a publish step`);
      assert.equal(
        steps.filter((step) => step.name === "Build all packages").length,
        1,
        `${jobName} has exactly one package build step`,
      );
      assert.equal(
        publishIndex,
        buildIndex + 1,
        `${jobName} publishes immediately after the package build`,
      );
      assert.equal(
        String(steps[buildIndex].run).trim(),
        "node --experimental-strip-types scripts/ci-build-workspaces.ts --full --include-community-templates",
        `${jobName} must serialize prerender apps through the helper and keep community templates`,
      );
      assert.doesNotMatch(String(steps[buildIndex].run), /pnpm -r build/);
    }
  });

  it("publishes nightly snapshots on a three-hour schedule, not per merge", () => {
    assert.deepEqual(trigger.schedule, [{ cron: "17 */3 * * *" }]);

    const detect = jobs["detect-nightly-changes"] as Workflow;
    assert.match(String(detect.if), /github\.event_name == 'schedule'/);
    const detectStep = (detect.steps as Workflow[]).find(
      (step) => step.id === "detect",
    );
    assert(detectStep);
    const detectSource = String(detectStep.run);
    assert.match(detectSource, /event=schedule&branch=main&status=success/);
    assert.match(detectSource, /git diff --quiet "\$last_sha" HEAD/);

    const nightlyPaths = String((detectStep.env as Workflow).NIGHTLY_PATHS)
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    const push = trigger.push as { paths: string[] };
    assert.deepEqual(nightlyPaths, push.paths);
    for (const input of [
      "packages/mods/**",
      "packages/an-mod/**",
      "packages/an-mods/**",
      "packages/docs/public/mods/index.json",
    ]) {
      assert.ok(push.paths.includes(input), input);
    }
  });

  it("skips the stable verifier on ordinary pushes", () => {
    const verifier = jobs["verify-stable-merge"] as Workflow;
    assert.match(
      String(verifier.if),
      /github\.event_name == 'workflow_dispatch'/,
    );
    assert.match(
      String(verifier.if),
      /contains\(github\.event\.head_commit\.message, '\[stable-release\]'\)/,
    );
  });

  it("rejects a marked ordinary push from the stable lane", () => {
    const verifier = jobs["verify-stable-merge"] as Workflow;
    const release = jobs.release as Workflow;

    assert.doesNotMatch(String(release.if), /head_commit\.message/);
    assert.match(
      String(release.if),
      /needs\.verify-stable-merge\.outputs\.verified == 'true'/,
    );
    assert.match(JSON.stringify(verifier), /stable_marker/);
    assert.match(JSON.stringify(verifier), /ACTOR/);
    assert.match(JSON.stringify(verifier), /commits\/\$SHA\/pulls/);
  });

  it("keeps stable releases behind a manual dispatch or marked merge", () => {
    const verifier = jobs["verify-stable-merge"] as Workflow;
    const verifierSource = JSON.stringify(verifier);
    const release = jobs.release as Workflow;
    const condition = String(release.if);
    const notify = jobs["notify-downstream"] as Workflow;

    assert.match(
      condition,
      /needs\.verify-stable-merge\.outputs\.verified == 'true'/,
    );
    assert.match(verifierSource, /commits\/\$SHA\/pulls/);
    assert.match(verifierSource, /changeset-release\/main/);
    assert.match(verifierSource, /builder-io-integration\[bot\]/);
    assert.match(verifierSource, /merge_commit_sha == \$sha/);
    assert.deepEqual(notify.needs, ["release", "verify-stable-merge"]);
    assert.match(
      String(notify.if),
      /github\.event_name == 'workflow_dispatch'/,
    );
    assert.match(
      String(notify.if),
      /needs\.verify-stable-merge\.outputs\.verified == 'true'/,
    );
  });

  it("uses calculated semver bases for nightly snapshots", () => {
    const config = JSON.parse(
      readFileSync(".changeset/config.json", "utf8"),
    ) as { snapshot?: { useCalculatedVersion?: boolean } };

    assert.equal(config.snapshot?.useCalculatedVersion, true);
  });

  it("links snapshot-rewritten ranges to the workspace when refreshing the lockfile", () => {
    type Manifest = {
      version?: string;
      dependencies?: Record<string, string>;
      peerDependencies?: Record<string, string>;
    };
    const readManifest = (file: string) =>
      JSON.parse(readFileSync(file, "utf8")) as Manifest;
    const core = "@agent-native/core";
    const coreVersion = readManifest("packages/core/package.json").version;
    const dispatchPeer = readManifest("packages/dispatch/package.json")
      .peerDependencies?.[core];
    assert(coreVersion && dispatchPeer);
    const templateRange = coreVersion;

    const dir = mkdtempSync(path.join(tmpdir(), "an-snapshot-links-"));
    const write = (file: string, content: unknown) => {
      const target = path.join(dir, file);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(
        target,
        typeof content === "string"
          ? content
          : `${JSON.stringify(content, null, 2)}\n`,
      );
    };
    const fixtureManifest = (file: string) =>
      readManifest(path.join(dir, file));

    try {
      write("package.json", { name: "snapshot-fixture", private: true });
      write(
        "pnpm-workspace.yaml",
        "packages:\n  - packages/*\n  - templates/community/*\n",
      );
      write(".changeset/config.json", {
        ...JSON.parse(readFileSync(".changeset/config.json", "utf8")),
        changelog: false,
        fixed: [],
        ignore: [],
      });
      write(".changeset/core-patch.md", `---\n"${core}": patch\n---\n\nFix.\n`);
      write("packages/core/package.json", { name: core, version: coreVersion });
      write("packages/dispatch/package.json", {
        name: "@agent-native/dispatch",
        version: "1.0.0",
        peerDependencies: { [core]: dispatchPeer },
        devDependencies: { [core]: "workspace:*" },
      });
      write("templates/community/range-fixture/package.json", {
        name: "range-fixture",
        private: true,
        dependencies: { [core]: templateRange },
      });

      const version = spawnSync(
        process.execPath,
        [
          createRequire(import.meta.url).resolve("@changesets/cli/bin.js"),
          "version",
          "--snapshot",
          "nightly",
        ],
        { cwd: dir, encoding: "utf8" },
      );
      assert.equal(version.status, 0, version.stderr);

      const snapshot = fixtureManifest("packages/core/package.json").version;
      assert.match(String(snapshot), /-nightly-/);
      const dispatchSnapshotPeer = fixtureManifest(
        "packages/dispatch/package.json",
      ).peerDependencies?.[core];
      // oracle-change: snapshots now rewrite the peer alongside the workspace dev dependency.
      assert.equal(dispatchSnapshotPeer, snapshot);
      assert(semver.satisfies(String(snapshot), String(dispatchSnapshotPeer)));
      assert.equal(
        fixtureManifest("templates/community/range-fixture/package.json")
          .dependencies?.[core],
        snapshot,
      );

      for (const [jobName, stepName] of [
        ["publish-nightly", "Create nightly snapshot versions"],
        ["publish-dev-snapshot", "Create dev snapshot versions"],
      ]) {
        const step = ((jobs[jobName] as Workflow).steps as Workflow[]).find(
          (candidate) => candidate.name === stepName,
        );
        assert(step, stepName);
        const install = String(step.run)
          .split("\n")
          .map((line) => line.trim())
          .find((line) => line.startsWith("pnpm install"));
        assert(install, stepName);

        // Offline: an unpublished snapshot must resolve to the workspace.
        rmSync(path.join(dir, "pnpm-lock.yaml"), { force: true });
        const result = spawnSync(`${install} --offline`, {
          cwd: dir,
          encoding: "utf8",
          shell: true,
        });
        assert.equal(
          result.status,
          0,
          `${stepName}: ${result.stdout}${result.stderr}`,
        );
        const lock = parse(
          readFileSync(path.join(dir, "pnpm-lock.yaml"), "utf8"),
        ) as {
          importers: Record<
            string,
            { dependencies?: Record<string, { version: string }> }
          >;
        };
        assert.equal(
          lock.importers["templates/community/range-fixture"]?.dependencies?.[
            core
          ]?.version,
          "link:../../../packages/core",
          stepName,
        );
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("supports the next fixed-group Core release without the incompatible gap release", () => {
    const corePackage = JSON.parse(
      readFileSync("packages/core/package.json", "utf8"),
    ) as { version: string; exports?: Record<string, unknown> };
    const toolkitPackage = JSON.parse(
      readFileSync("packages/toolkit/package.json", "utf8"),
    ) as {
      peerDependencies?: Record<string, string>;
      peerDependenciesMeta?: Record<string, { optional?: boolean }>;
    };
    const changesetConfig = JSON.parse(
      readFileSync(".changeset/config.json", "utf8"),
    ) as { fixed?: string[][] };

    assert.ok(corePackage.exports?.["./shared"]);
    const fixedGroup =
      changesetConfig.fixed?.find((group) =>
        group.includes("@agent-native/core"),
      ) ?? [];
    assert.ok(fixedGroup.includes("@agent-native/toolkit"));
    const corePeerRange =
      toolkitPackage.peerDependencies?.["@agent-native/core"];
    assert.ok(corePeerRange);

    // A fixed group releases every member at the largest bump any pending
    // changeset gives one of them, so the next Core is not always a patch.
    const nextCoreRelease = semver.inc(
      corePackage.version,
      pendingFixedGroupBump(fixedGroup),
    );
    assert.ok(nextCoreRelease);
    assert.ok(
      semver.satisfies(nextCoreRelease, corePeerRange),
      `Toolkit must accept the next fixed-group Core release, ${nextCoreRelease}`,
    );

    for (const coreVersion of ["0.205.1", "0.220.1", "0.221.1"]) {
      assert.equal(
        semver.satisfies(coreVersion, corePeerRange),
        false,
        `Toolkit must not accept Core ${coreVersion} before the generation API requirement`,
      );
    }

    assert.ok(semver.satisfies(corePackage.version, corePeerRange));

    assert.equal(
      toolkitPackage.peerDependenciesMeta?.["@agent-native/core"]?.optional,
      true,
    );
  });

  it("keeps the release changeset package list aligned with the publisher", () => {
    const source = readFileSync("scripts/create-release-changeset.ts", "utf8");
    assert.match(source, /NPM_PUBLISH_PACKAGE_NAMES/);
    assert.equal(NPM_PUBLISH_PACKAGE_NAMES.length, 17);
  });

  it("only uploads aliases after their exact Mods dependency is fetchable", (t) => {
    const dir = mkdtempSync(path.join(tmpdir(), "an-mod-release-"));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    for (const subdir of [
      "scripts",
      "bin",
      ".changeset",
      "packages/mods",
      "packages/an-mod",
      "packages/an-mods",
    ]) {
      mkdirSync(path.join(dir, subdir), { recursive: true });
    }
    for (const script of [
      "changeset-publish-sequential.ts",
      "public-package-names.ts",
    ]) {
      copyFileSync(
        path.join("scripts", script),
        path.join(dir, "scripts", script),
      );
    }
    const config = JSON.parse(readFileSync(".changeset/config.json", "utf8"));
    const names = ["@agent-native/mods", "an-mod", "an-mods"];
    writeFileSync(
      path.join(dir, "package.json"),
      '{"name":"mods-fixture","type":"module","private":true}',
    );
    writeFileSync(
      path.join(dir, "pnpm-workspace.yaml"),
      "packages: [packages/*]\n",
    );
    writeFileSync(
      path.join(dir, ".changeset/config.json"),
      JSON.stringify({
        ...config,
        changelog: false,
        fixed: config.fixed.filter((group: string[]) =>
          group.includes("an-mod"),
        ),
        ignore: config.ignore.filter((name: string) => names.includes(name)),
      }),
    );
    for (const folder of ["mods", "an-mod", "an-mods"]) {
      const file = `packages/${folder}/package.json`;
      const { name, version, dependencies } = JSON.parse(
        readFileSync(file, "utf8"),
      );
      writeFileSync(
        path.join(dir, file),
        JSON.stringify({ name, version, dependencies }),
      );
    }
    for (const alias of ["an-mod", "an-mods"]) {
      const scope = path.join(
        dir,
        "packages",
        alias,
        "node_modules/@agent-native",
      );
      mkdirSync(scope, { recursive: true });
      symlinkSync(
        path.join(dir, "packages/mods"),
        path.join(scope, "mods"),
        "dir",
      );
    }
    writeFileSync(
      path.join(dir, ".changeset/alias.md"),
      '---\n"an-mod": patch\n---\n\nAlias fix.\n',
    );
    execFileSync(
      process.execPath,
      [
        createRequire(import.meta.url).resolve("@changesets/cli/bin.js"),
        "version",
        "--snapshot",
        "nightly",
      ],
      { cwd: dir },
    );
    const { version } = JSON.parse(
      readFileSync(path.join(dir, "packages/mods/package.json"), "utf8"),
    );
    assert.match(version, /-nightly-/);
    writeFileSync(
      path.join(dir, "bin/git"),
      '#!/bin/sh\n[ "$1" = ls-remote ] && echo existing-tag\n',
      { mode: 0o755 },
    );
    writeFileSync(
      path.join(dir, "bin/npm"),
      `#!/bin/sh
case "$1:$2:$3" in
  --version::) echo 11.21.0 ;;
  view:*@${version}:version) echo E404 >&2; exit 1 ;;
  view:*:version) echo '"0.1.0"' ;;
  publish:*) tar -xOf "$2" package/package.json | node -p 'const p=JSON.parse(require("fs").readFileSync(0)); [p.name,p.version,p.dependencies?.["@agent-native/mods"]].join(" ")' >> calls ;;
  pack:@agent-native/mods@${version}:*) echo fetch >> calls; exit "$FETCH_STATUS" ;;
  *) exit 2 ;;
esac
`,
      { mode: 0o755 },
    );
    for (const status of [0, 1]) {
      writeFileSync(path.join(dir, "calls"), "");
      const result = spawnSync(
        process.execPath,
        ["scripts/changeset-publish-sequential.ts"],
        {
          cwd: dir,
          encoding: "utf8",
          env: {
            ...process.env,
            PATH: `${path.join(dir, "bin")}${path.delimiter}${process.env.PATH}`,
            FETCH_STATUS: String(status),
            AGENT_NATIVE_NPM_AVAILABILITY_TIMEOUT_MS: "100",
            GITHUB_OUTPUT: path.join(dir, "output"),
          },
        },
      );
      assert.equal(result.status, status, result.stdout + result.stderr);
      const calls = readFileSync(path.join(dir, "calls"), "utf8")
        .trim()
        .split("\n")
        .map((line) => line.trim());
      assert.equal(calls.shift(), `@agent-native/mods ${version}`);
      assert.equal(calls.shift(), "fetch");
      // A failed fetch can retry at the deadline. Neither alias may publish.
      if (status !== 0) {
        assert.ok(calls.every((call) => call === "fetch"));
      } else {
        assert.deepEqual(calls, [
          `an-mod ${version} ${version}`,
          `an-mods ${version} ${version}`,
        ]);
      }
    }
  });

  it("allows npm propagation to settle before failing a publish", () => {
    assert.equal(DEFAULT_NPM_AVAILABILITY_TIMEOUT_MS, 60 * 60_000);
  });

  const publishedConflict = `npm error You cannot publish over the previously published versions: 0.242.0.
{"error":{"summary":"You cannot publish over the previously published versions: 0.242.0.","detail":""}}`;

  it("recognizes npm's already-published error with or without E403", () => {
    assert.equal(isAlreadyPublished(publishedConflict), true);
    assert.equal(
      isAlreadyPublished(`npm error code E403\n${publishedConflict}`),
      true,
    );
    assert.equal(isAlreadyPublished(publishedConflict.toUpperCase()), true);
    assert.equal(
      isAlreadyPublished("npm error code E403\nnpm error 403 Forbidden"),
      false,
    );
    assert.equal(
      isAlreadyPublished("npm error code E404\nnpm error 404 Not Found"),
      false,
    );
  });

  it("recovers a published version after a stale npm read without duplicating an origin tag", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "agent-native-publish-retry-"));
    const pkg = { name: "@agent-native/core", version: "0.242.0" };
    const tag = `${pkg.name}@${pkg.version}`;
    try {
      for (const subdir of ["scripts", "bin", ".changeset", "packages/core"]) {
        mkdirSync(path.join(dir, subdir), { recursive: true });
      }
      for (const file of [
        "changeset-publish-sequential.ts",
        "public-package-names.ts",
      ]) {
        copyFileSync(
          path.join("scripts", file),
          path.join(dir, "scripts", file),
        );
      }
      writeFileSync(path.join(dir, ".changeset/config.json"), "{}");
      writeFileSync(
        path.join(dir, "packages/core/package.json"),
        JSON.stringify(pkg),
      );
      writeFileSync(
        path.join(dir, "bin/npm"),
        `#!/bin/sh
case "$1:$2:$3" in
  --version::) echo 11.21.0 ;;
  view:${tag}:version) echo 'npm error code E404' >&2; exit 1 ;;
  view:${pkg.name}:version) echo '"0.241.0"' ;;
  publish:*)
    cat >&2 <<'EOF'
${publishedConflict}
EOF
    exit 1 ;;
  pack:${tag}:*) echo fetch >> calls ;;
  view:${pkg.name}:dist-tags) echo '{"dist-tags":{}}' ;;
  dist-tag:add:${tag}) echo promote >> calls ;;
  view:${pkg.name}:dist-tags.latest) echo '"${pkg.version}"' ;;
  *) echo "Unexpected npm call: $*" >&2; exit 2 ;;
esac
`,
        { mode: 0o755 },
      );
      writeFileSync(
        path.join(dir, "bin/git"),
        `#!/bin/sh
case "$1" in
  ls-remote)
    if [ "$ORIGIN_HAS_TAG" = true ]; then echo "fake-sha refs/tags/$4"; fi ;;
  rev-parse) exit 1 ;;
  tag) echo "tag $2" >> calls ;;
  *) echo "Unexpected git call: $*" >&2; exit 2 ;;
esac
`,
        { mode: 0o755 },
      );

      for (const originHasTag of [false, true]) {
        const calls = path.join(dir, "calls");
        const output = path.join(dir, "output");
        writeFileSync(calls, "");
        writeFileSync(output, "");
        const result = spawnSync(
          process.execPath,
          ["scripts/changeset-publish-sequential.ts"],
          {
            cwd: dir,
            encoding: "utf8",
            env: {
              ...process.env,
              PATH: `${path.join(dir, "bin")}${path.delimiter}${process.env.PATH}`,
              ORIGIN_HAS_TAG: String(originHasTag),
              GITHUB_OUTPUT: output,
              AGENT_NATIVE_NPM_DIST_TAG: "latest",
            },
            timeout: 30_000,
          },
        );
        assert.equal(
          result.status,
          0,
          `${result.error ?? ""}\n${result.stdout}${result.stderr}`,
        );
        assert.match(
          result.stderr,
          /You cannot publish over the previously published versions/,
        );
        assert.equal(
          readFileSync(calls, "utf8"),
          originHasTag ? "" : `fetch\npromote\ntag ${tag}\n`,
        );
        assert.deepEqual(
          result.stdout
            .split("\n")
            .filter((line) => line.startsWith("New tag:")),
          originHasTag ? [] : [`New tag:  ${tag}`],
        );
        assert.equal(
          readFileSync(output, "utf8"),
          `published-packages=${JSON.stringify(originHasTag ? [] : [pkg])}\n`,
        );
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("waits for npm staged versions to become fetchable before tagging", () => {
    const stagedConflict =
      'npm error code E409\nnpm error 409 Conflict - PUT https://registry.npmjs.org/@agent-native%2fdispatch - Cannot publish over previously staged version "0.38.7".';

    assert.equal(isAlreadyStaged(stagedConflict), true);
    assert.equal(
      isAlreadyStaged("npm error code E409\nnpm error 409 Conflict"),
      false,
    );
    assert.match(
      publisherSource,
      /if \(isAlreadyStaged\(output\)\)[\s\S]*?return true;/,
    );
  });

  it("tells a missing Trusted Publisher apart from a brand-new package on a 404", () => {
    const refusedPut = [
      "npm error code E404",
      "npm error 404 Not Found - PUT https://registry.npmjs.org/@agent-native%2fdesign-system - Not found",
      "npm error 404  The requested resource '@agent-native/design-system@0.236.0-nightly-20261130152952' could not be found or you do not have permission to access it.",
    ].join("\n");

    assert.equal(
      publishNotFoundCause(refusedPut, true),
      "no-trusted-publisher",
    );
    assert.equal(publishNotFoundCause(refusedPut, false), "new-package");
    assert.equal(
      publishNotFoundCause(
        "npm error code E403\nnpm error 403 Forbidden",
        true,
      ),
      null,
    );

    const existingHint = publishNotFoundHint(
      "@agent-native/design-system",
      "packages/design-system",
      "no-trusted-publisher",
    );
    assert.match(existingHint, /is already on npm/);
    assert.match(existingHint, /Trusted Publisher/);
    assert.match(existingHint, /workflow auto-publish\.yml/);
    assert.match(existingHint, /environment npm-publish/);
    assert.doesNotMatch(existingHint, /does not exist on npm yet/);

    const newHint = publishNotFoundHint(
      "@agent-native/new-package",
      "packages/new-package",
      "new-package",
    );
    assert.match(newHint, /does not exist on npm yet/);
    assert.match(newHint, /cd packages\/new-package && npm publish/);
  });

  it("validates Changesets YAML frontmatter", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "agent-native-changeset-"));
    const changeset = path.join(dir, "invalid.md");

    try {
      writeFileSync(changeset, "Not a changeset\n");
      assert.throws(
        () => packagesCoveredBy(changeset),
        /expected YAML frontmatter between --- lines/,
      );

      writeFileSync(
        changeset,
        '---\n"@agent-native/core": nonsense\n---\nInvalid bump\n',
      );
      assert.throws(
        () => packagesCoveredBy(changeset),
        /expected package entries with none, patch, minor, or major bumps/,
      );

      writeFileSync(
        changeset,
        '---\n"@agent-native/core": patch\n---not-a-closing-delimiter\n',
      );
      assert.throws(
        () => packagesCoveredBy(changeset),
        /expected YAML frontmatter between --- lines/,
      );

      writeFileSync(
        changeset,
        '---\n"@agent-native/core": patch\n"@agent-native/core": minor\n---\n',
      );
      assert.throws(
        () => packagesCoveredBy(changeset),
        /invalid YAML frontmatter/,
      );

      writeFileSync(changeset, "---\n- patch\n---\n");
      assert.throws(
        () => packagesCoveredBy(changeset),
        /expected a YAML package-to-bump map/,
      );

      writeFileSync(
        changeset,
        '---\n"@agent-native/core": "patch" # release\n"@agent-native/dispatch": none\n"@agent-native/pinpoint": minor\n"@agent-native/toolkit": major\n---\nValid bumps\n',
      );
      assert.deepEqual(packagesCoveredBy(changeset), [
        "@agent-native/core",
        "@agent-native/dispatch",
        "@agent-native/pinpoint",
        "@agent-native/toolkit",
      ]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("installs the YAML parser before checking changesets in CI", () => {
    assert.equal(ciLintJob.name, "Lint & format");
    const steps = ciLintJob.steps;
    const install = steps.findIndex(
      (step) => step.uses === "./.github/actions/setup-pnpm",
    );
    const check = steps.findIndex(
      (step) => step.run === "node scripts/check-changeset.mjs",
    );
    const bumpPolicy = steps.findIndex(
      (step) => step.run === "node scripts/guard-no-major-changeset.mjs",
    );
    assert.ok(install >= 0 && install < check && check < bumpPolicy);
    assert.equal(steps[install].id, "setup");
    for (const index of [check, bumpPolicy]) {
      const condition = String(steps[index].if);
      assert.match(condition, /!cancelled\(\)/);
      assert.match(condition, /needs\.change-scope\.result == 'success'/);
      assert.match(condition, /steps\.setup\.outcome == 'success'/);
      assert.match(
        condition,
        /needs\.change-scope\.outputs\.changeset == 'true'/,
      );
      assert.match(condition, /head\.ref != 'changeset-release\/main'/);
    }
    assert.equal(
      (steps[check].env as Workflow).GITHUB_BASE_REF,
      "${{ github.base_ref }}",
    );
  });

  it("installs from the frozen lockfile without restoring the pnpm store", () => {
    const action = parse(
      readFileSync(".github/actions/setup-pnpm/action.yml", "utf8"),
    ) as { runs: { steps: Workflow[] } };
    const steps = action.runs.steps;
    const setupNode = steps.find((step) =>
      String(step.uses).startsWith("actions/setup-node@"),
    );
    assert(setupNode);
    assert.equal((setupNode.with as Workflow).cache, undefined);
    assert(
      !steps.some((step) =>
        String((step.with as Workflow | undefined)?.path).includes(
          "pnpm/store",
        ),
      ),
    );

    const install = steps.find((step) => step.name === "Install dependencies");
    assert(install);
    assert.notEqual(install["continue-on-error"], true);
    const dir = mkdtempSync(path.join(tmpdir(), "ci-pnpm-install-"));
    try {
      const pnpm = path.join(dir, "pnpm");
      writeFileSync(
        pnpm,
        '#!/bin/bash\nprintf "%s\\n" "$*"\nexit "${TEST_EXIT:-0}"\n',
      );
      chmodSync(pnpm, 0o755);
      for (const [mode, expected] of [
        ["full", "install --frozen-lockfile"],
        ["no-scripts", "install --frozen-lockfile --ignore-scripts"],
      ]) {
        const script = String(install.run)
          .replaceAll("${{ inputs.install }}", mode)
          .replaceAll("${{ inputs.filter }}", "");
        const env = { ...process.env, PATH: `${dir}:${process.env.PATH}` };
        const success = spawnSync("bash", ["-e", "-c", script], {
          env,
          encoding: "utf8",
        });
        assert.equal(success.status, 0);
        assert.equal(success.stdout.trim(), expected);
        const failure = spawnSync("bash", ["-e", "-c", script], {
          env: { ...env, TEST_EXIT: "9" },
          encoding: "utf8",
        });
        assert.equal(failure.status, 9);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("consumes concurrent public changesets after stable publication", () => {
    const release = jobs.release as Workflow;
    const releaseSteps = release.steps as Workflow[];
    const build = releaseSteps.find(
      (step) => step.name === "Build publishable packages",
    );
    assert(build);
    const buildFilters = [
      ...String(build.run).matchAll(/--filter\s+([^\s]+)/g),
    ].map((match) => match[1].replace(/^['"]|['"]$/g, ""));
    assert.deepEqual(
      buildFilters,
      NPM_PUBLISH_PACKAGE_NAMES.map((name) => `${name}...`),
    );

    const hold = releaseSteps.find(
      (step) => step.name === "Hold pending changesets for stable publication",
    );
    assert(hold);
    const policy = releaseSteps.find(
      (step) => step.name === "Enforce package bump policy",
    );
    assert(policy);
    assert.equal(policy.run, "node scripts/guard-no-major-changeset.mjs");
    assert.match(String(hold.if), /github\.event_name == 'push'/);
    assert.match(JSON.stringify(hold), /RUNNER_TEMP/);
    assert.match(String(hold.run), /changeset status --output/);
    assert.match(JSON.stringify(hold), /README\.md/);
    for (const packageName of NPM_PUBLISH_PACKAGE_NAMES) {
      assert.match(
        String(hold.run),
        new RegExp(packageName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
      );
    }

    const changesets = releaseSteps.find(
      (step) => step.name === "Create stable Release PR or publish to npm",
    );
    assert(changesets);
    const options = changesets.with as Workflow;
    assert.equal(options.version, "pnpm changeset:release-version");
    assert.equal(options["version-script"], undefined);
    const packageScripts = JSON.parse(readFileSync("package.json", "utf8"))
      .scripts as Record<string, string>;
    assert.equal(
      packageScripts["changeset:release-version"],
      "pnpm changeset:version && pnpm changelog:compact && pnpm install --frozen-lockfile --lockfile-only --ignore-scripts",
    );
    assert.equal(
      packageScripts["changeset:version"],
      "pnpm exec tsx scripts/changeset-version-stable.ts",
    );

    const consume = releaseSteps.find(
      (step) => step.name === "Consume concurrent public-package changesets",
    );
    assert(consume);
    assert.match(String(consume.if), /github\.event_name == 'push'/);
    assert.match(String(consume.if), /steps\.changesets\.outcome == 'success'/);
    assert.match(String(consume.run), /git push origin HEAD:main/);
    assert.match(String(consume.run), /main:refs\/remotes\/origin\/main/);
    assert.match(String(consume.run), /git rebase --autostash origin\/main/);
    assert.match(String(consume.run), /git diff --name-only --diff-filter=U/);
    assert.match(
      String(consume.run),
      /Autostash restoration conflicted after rebase/,
    );
    assert.match(String(consume.run), /git cat-file -e/);
    assert.match(String(consume.run), /\[skip ci\]/);

    const restore = releaseSteps.find(
      (step) => step.name === "Restore pending changesets",
    );
    assert(restore);
    assert.match(String(restore.if), /always\(\)/);
    assert.match(String(restore.run), /consume-stable-changesets\.outcome/);

    const validateIndex = releaseSteps.findIndex(
      (step) => step.name === "Validate changesets",
    );
    const holdIndex = releaseSteps.indexOf(hold);
    const policyIndex = releaseSteps.indexOf(policy);
    const changesetsIndex = releaseSteps.indexOf(changesets);
    const consumeIndex = releaseSteps.indexOf(consume);
    const restoreIndex = releaseSteps.indexOf(restore);
    assert(holdIndex < validateIndex);
    assert(policyIndex < holdIndex);
    assert(holdIndex < changesetsIndex);
    assert(changesetsIndex < consumeIndex);
    assert(consumeIndex < restoreIndex);
    assert(changesetsIndex < restoreIndex);
  });

  it("keeps release credentials valid for a publish that outlasts the app token", () => {
    // An app installation token lives one hour. A stable publish runs longer
    // and pushes its tags at the very end, so neither that push nor the
    // follow-up push to main may use the token minted when the job started.
    const releaseSteps = (jobs.release as Workflow).steps as Workflow[];
    const stepNamed = (name: string) => {
      const step = releaseSteps.find((candidate) => candidate.name === name);
      assert(step, `missing step: ${name}`);
      return step;
    };

    const checkout = releaseSteps.find((step) =>
      String(step.uses).startsWith("actions/checkout@"),
    );
    assert(checkout);
    assert.match(
      String((checkout.with as Workflow)["persist-credentials"]),
      /github\.event_name != 'push'/,
    );

    const changesets = stepNamed("Create stable Release PR or publish to npm");
    assert.match(
      String((changesets.env as Workflow).GITHUB_TOKEN),
      /github\.event_name == 'push' && github\.token \|\| steps\.app-token\.outputs\.token/,
    );

    const fresh = stepNamed(
      "Generate fresh app token for the post-publish push",
    );
    assert.equal(fresh.id, "app-token-post-publish");
    assert.match(String(fresh.if), /github\.event_name == 'push'/);
    assert.match(String(fresh.if), /steps\.changesets\.outcome == 'success'/);
    assert.match(String(fresh.uses), /actions\/create-github-app-token/);

    const consume = stepNamed("Consume concurrent public-package changesets");
    assert.match(
      String((consume.env as Workflow).POST_PUBLISH_TOKEN),
      /steps\.app-token-post-publish\.outputs\.token/,
    );
    assert.match(
      String(consume.run),
      /http\.https:\/\/github\.com\/\.extraheader/,
    );

    assert(releaseSteps.indexOf(changesets) < releaseSteps.indexOf(fresh));
    assert(releaseSteps.indexOf(fresh) < releaseSteps.indexOf(consume));
  });

  it("updates plain internal dependency ranges only in non-stable releases", async () => {
    const { getPackages } = changesetsRequire("@manypkg/get-packages") as {
      getPackages: (cwd: string) => Promise<unknown>;
    };
    const { parse: parseChangesetConfig } = changesetsRequire(
      "@changesets/config",
    ) as { parse: (json: unknown, packages: unknown) => unknown };
    const assembleReleasePlan = (
      changesetsRequire("@changesets/assemble-release-plan") as {
        default: (
          changesets: unknown[],
          packages: unknown,
          config: unknown,
          preState: undefined,
        ) => { releases: Array<{ name: string; type: string }> };
      }
    ).default;

    const dir = mkdtempSync(path.join(tmpdir(), "stable-range-fixture-"));
    const write = (file: string, content: unknown) => {
      const target = path.join(dir, file);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(
        target,
        typeof content === "string"
          ? content
          : `${JSON.stringify(content, null, 2)}\n`,
      );
    };

    try {
      write("package.json", { name: "stable-range-fixture", private: true });
      write(
        "pnpm-workspace.yaml",
        "packages:\n  - packages/*\n  - templates/community/*\n",
      );
      const config = {
        ...JSON.parse(readFileSync(".changeset/config.json", "utf8")),
        changelog: false,
        fixed: [],
        ignore: [],
        linked: [],
      };
      const configSource = `${JSON.stringify(config, null, 2)}\n`;
      write(".changeset/config.json", configSource);

      const core = "@agent-native/core";
      const coreVersion = (
        JSON.parse(readFileSync("packages/core/package.json", "utf8")) as {
          version: string;
        }
      ).version;
      write("packages/core/package.json", { name: core, version: coreVersion });
      write("templates/community/range-fixture/package.json", {
        name: "range-fixture",
        version: "1.0.0",
        private: true,
        dependencies: { [core]: coreVersion },
      });
      write(
        ".changeset/core-patch.md",
        `---\n"${core}": patch\n---\n\nCore patch.\n`,
      );

      const packages = (await getPackages(dir)) as {
        packages: Array<{
          packageJson: {
            name: string;
            version?: string;
            dependencies?: Record<string, string>;
          };
        }>;
      };
      const changesets = [
        {
          id: "core-patch",
          summary: "Core patch",
          releases: [{ name: core, type: "patch" }],
        },
      ];
      const releasesWith = (source: string) =>
        assembleReleasePlan(
          changesets,
          packages,
          parseChangesetConfig(JSON.parse(source), packages),
          undefined,
        ).releases;

      const stable = releasesWith(stableChangesetConfig(configSource)).map(
        (release) => release.name,
      );
      assert(stable.includes(core));
      assert(!stable.includes("range-fixture"));
      assert(
        releasesWith(configSource).some(
          (release) => release.name === "range-fixture",
        ),
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("keeps the real private QR template out of stable release plans", async () => {
    const { getPackages } = changesetsRequire("@manypkg/get-packages") as {
      getPackages: (cwd: string) => Promise<unknown>;
    };
    const { parse: parseChangesetConfig } = changesetsRequire(
      "@changesets/config",
    ) as { parse: (json: unknown, packages: unknown) => unknown };
    const assembleReleasePlan = (
      changesetsRequire("@changesets/assemble-release-plan") as {
        default: (
          changesets: unknown[],
          packages: unknown,
          config: unknown,
          preState: undefined,
        ) => { releases: Array<{ name: string; type: string }> };
      }
    ).default;

    const packages = (await getPackages(process.cwd())) as {
      packages: Array<{
        packageJson: {
          name: string;
          version?: string;
          private?: boolean;
          dependencies?: Record<string, string>;
        };
      }>;
    };
    const corePackage = packages.packages.find(
      (pkg) => pkg.packageJson.name === "@agent-native/core",
    );
    const qrPackage = packages.packages.find(
      (pkg) => pkg.packageJson.name === "qr",
    );
    assert(corePackage?.packageJson.version && qrPackage);
    const qrManifest = JSON.parse(
      readFileSync("templates/community/qr/package.json", "utf8"),
    ) as {
      version?: string;
      dependencies?: Record<string, string>;
    };
    assert.equal(qrPackage.packageJson.version, qrManifest.version);
    assert.equal(qrPackage.packageJson.private, true);
    assert.equal(
      qrPackage.packageJson.dependencies?.["@agent-native/core"],
      qrManifest.dependencies?.["@agent-native/core"],
    );

    const sharedConfig = readFileSync(".changeset/config.json", "utf8");
    const corePatch = [
      {
        id: "core-patch",
        summary: "Core patch",
        releases: [{ name: "@agent-native/core", type: "patch" }],
      },
    ];
    const releasesWith = (configSource: string) =>
      assembleReleasePlan(
        corePatch,
        packages,
        parseChangesetConfig(JSON.parse(configSource), packages),
        undefined,
      ).releases;

    const stable = releasesWith(stableChangesetConfig(sharedConfig)).map(
      (release) => release.name,
    );
    const fixedGroup = (JSON.parse(sharedConfig) as { fixed: string[][] })
      .fixed[0];
    for (const name of fixedGroup) assert(stable.includes(name), name);
    assert(!stable.includes("qr"));
    assert(
      !releasesWith(sharedConfig).some((release) => release.name === "qr"),
    );
  });

  it("leaves the shared Changesets config moving snapshot peer ranges", () => {
    // Snapshot workflows keep the shared config so ranges that reject
    // prereleases can still be rewritten to their published snapshot.
    const config = JSON.parse(
      readFileSync(".changeset/config.json", "utf8"),
    ) as Record<string, unknown>;
    assert.notEqual(config.bumpVersionsWithWorkspaceProtocolOnly, true);
  });

  it("accepts the next Core prerelease tuple for Dispatch app-only visibility", () => {
    const dispatch = JSON.parse(
      readFileSync("packages/dispatch/package.json", "utf8"),
    ) as { peerDependencies?: Record<string, string> };
    const corePeerRange = dispatch.peerDependencies?.["@agent-native/core"];
    assert(corePeerRange);
    const minimum = semver.minVersion(corePeerRange);
    assert(minimum);
    // Not `satisfies`: a prerelease of a newer tuple never satisfies a range
    // floor on an older one, so this broke each time the release raised the
    // peer floor.
    assert(semver.gte(minimum.version, "0.222.0-0"));
    const tuple = `${minimum.major}.${minimum.minor}.${minimum.patch}`;
    const core = JSON.parse(
      readFileSync("packages/core/package.json", "utf8"),
    ) as {
      version: string;
    };
    for (const version of [
      `${tuple}-beta.0`,
      `${tuple}-rc.0`,
      tuple,
      core.version,
    ]) {
      assert(semver.satisfies(version, corePeerRange), version);
    }
    assert(!semver.satisfies("0.221.1", corePeerRange));
  });

  it("restores the shared Changesets config when a stable version run fails", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "changeset-config-"));
    const configPath = path.join(dir, "config.json");
    const original = '{\n  "baseBranch": "main"\n}\n';
    writeFileSync(configPath, original);

    try {
      await assert.rejects(
        withStableChangesetConfig(() => {
          const during = JSON.parse(readFileSync(configPath, "utf8"));
          assert.equal(during.bumpVersionsWithWorkspaceProtocolOnly, true);
          throw new Error("version failed");
        }, configPath),
        /version failed/,
      );
      assert.equal(readFileSync(configPath, "utf8"), original);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  describe("stable release Core peer floors", () => {
    const core = "@agent-native/core";
    const withPackages = async (
      run: (
        write: (dir: string, manifest: Record<string, unknown>) => void,
        packagesDir: string,
      ) => Promise<void>,
    ) => {
      const packagesDir = mkdtempSync(path.join(tmpdir(), "core-peer-floor-"));
      const write = (dir: string, manifest: Record<string, unknown>) => {
        mkdirSync(path.join(packagesDir, dir), { recursive: true });
        writeFileSync(
          path.join(packagesDir, dir, "package.json"),
          `${JSON.stringify(manifest, null, 2)}\n`,
        );
      };
      try {
        await run(write, packagesDir);
      } finally {
        rmSync(packagesDir, { recursive: true, force: true });
      }
    };
    const corePeer = (packagesDir: string, dir: string) =>
      JSON.parse(
        readFileSync(path.join(packagesDir, dir, "package.json"), "utf8"),
      ).peerDependencies[core];

    it("raises a released package's floor to the Core it was released beside", async () => {
      await withPackages(async (write, packagesDir) => {
        write("core", { name: core, version: "0.223.0" });
        write("dispatch", {
          name: "@agent-native/dispatch",
          version: "0.40.0",
          peerDependencies: { [core]: ">=0.222.0-0" },
        });
        write("otel", {
          name: "@agent-native/otel",
          version: "0.1.30",
          peerDependencies: { [core]: ">=0.200.0" },
        });
        const before = await readPackageVersions(packagesDir);
        write("core", { name: core, version: "0.224.0" });
        write("dispatch", {
          name: "@agent-native/dispatch",
          version: "0.41.0",
          peerDependencies: { [core]: ">=0.222.0-0" },
        });

        assert.deepEqual(
          await raiseReleasedCorePeerFloors(before, packagesDir),
          [`@agent-native/dispatch: ${core}@>=0.224.0-0`],
        );
        assert.equal(corePeer(packagesDir, "dispatch"), ">=0.224.0-0");
        assert.equal(corePeer(packagesDir, "otel"), ">=0.200.0");
      });
    });

    it("refuses to replace a Core peer range that is not a floor", async () => {
      await withPackages(async (write, packagesDir) => {
        write("core", { name: core, version: "0.224.0" });
        const before = await readPackageVersions(packagesDir);
        write("pinpoint", {
          name: "@agent-native/pinpoint",
          version: "0.2.0",
          peerDependencies: { [core]: "^0.200.0" },
        });

        await assert.rejects(
          raiseReleasedCorePeerFloors(before, packagesDir),
          /Only a ">=" floor can be raised/,
        );
        assert.equal(corePeer(packagesDir, "pinpoint"), "^0.200.0");
      });
    });
  });

  it("accepts all synchronized community QR template pins and rejects other catalog changes", () => {
    const basePackage = Buffer.from('{"name":"qr","version":"0.40.35"}\n');
    const headPackage = Buffer.from('{"name":"qr","version":"0.40.36"}\n');
    const headReadme = Buffer.from("updated QR template docs\n");
    const headAction = Buffer.from("updated QR action\n");
    const source = (pins: Map<string, string>) => `
      templatePath: "templates/community/qr",
      files: [
        ${["package.json", "README.md", "actions/run.ts"]
          .map(
            (path) => `{
          path: "${path}",
          blobSha: "${pins.get(path)}",
        }`,
          )
          .join(",\n        ")},
      ],
    },`;
    const baseSource = source(
      new Map([
        ["package.json", gitBlobSha(basePackage)],
        ["README.md", "b".repeat(40)],
        ["actions/run.ts", "d".repeat(40)],
      ]),
    );
    const headFiles = new Map([
      ["package.json", headPackage],
      ["README.md", headReadme],
      ["actions/run.ts", headAction],
    ]);
    const headPins = new Map(
      [...headFiles].map(([path, content]) => [path, gitBlobSha(content)]),
    );
    const headSource = source(headPins);

    assert.doesNotThrow(() =>
      assertCommunityQrFilePinsSynced(baseSource, headSource, headPins),
    );
    assert.throws(
      () =>
        assertCommunityQrFilePinsSynced(
          baseSource,
          source(new Map(headPins).set("package.json", "c".repeat(40))),
          headPins,
        ),
      /Head QR template blob pin does not match package.json/,
    );
    assert.throws(
      () =>
        assertCommunityQrFilePinsSynced(
          baseSource,
          headSource,
          new Map([...headPins].filter(([path]) => path !== "README.md")),
        ),
      /Missing head QR template blob for README.md/,
    );
    assert.throws(
      () =>
        assertCommunityQrFilePinsSynced(
          baseSource,
          headSource.replace(
            'templatePath: "templates/community/qr",',
            'templatePath: "templates/community/qr",\n      description: "unexpected",',
          ),
          headPins,
        ),
      /Community app catalog does not match the synchronized QR template file pins/,
    );
  });

  it("rejects incomplete or capped pull request file listings", () => {
    assert.deepEqual(assertCompletePullRequestFiles(["one", "two"], 2), [
      "one",
      "two",
    ]);
    assert.throws(
      () => assertCompletePullRequestFiles(["one"], 2),
      /GitHub returned 1 of 2 changed pull request files/,
    );
    assert.throws(
      () => assertCompletePullRequestFiles([], 3_000),
      /endpoint is capped at 3000/,
    );
  });

  it("rejects pull request file lists at GitHub's 3,000-file cap", () => {
    const belowLimit = Array.from(
      { length: 2_999 },
      (_, index) => `file-${index}.txt`,
    ).join("\n");
    const atLimit = Array.from(
      { length: 3_000 },
      (_, index) => `file-${index}.txt`,
    ).join("\n");

    assert.equal(parseCompletePullRequestFiles(belowLimit).length, 2_999);
    assert.throws(
      () => parseCompletePullRequestFiles(atLimit),
      /pull request files API reached its 3,000-file limit/,
    );
  });

  it("checks complete release paths as filenames and rejects embedded newlines", () => {
    const allowedFiles = [
      ".changeset/release.md",
      "packages/core/package.json",
      "packages/dispatch/src/server/lib/community-apps.ts",
    ];
    assert.deepEqual(
      assertReleaseOnlyPullRequestFiles(allowedFiles, allowedFiles.length),
      allowedFiles,
    );
    assert.throws(
      () =>
        assertReleaseOnlyPullRequestFiles(
          [".changeset/release.md\npackages/core/package.json"],
          1,
        ),
      /filename with control characters/,
    );
    assert.throws(
      () => assertReleaseOnlyPullRequestFiles(["README.md"], 1),
      /unexpected release PR path/,
    );
    assert.throws(
      () => assertReleaseOnlyPullRequestFiles(["package.json"], 2),
      /returned 1 of 2 changed pull request files/,
    );
    assert.throws(
      () => assertReleaseOnlyPullRequestFiles([], 3_000),
      /endpoint is capped at 3000/,
    );
  });

  it("collects filenames from every paginated GitHub file response", () => {
    assert.deepEqual(
      extractPullRequestFileNames([
        [{ filename: ".changeset/release.md" }],
        [
          { filename: "package.json" },
          { filename: "packages/core/CHANGELOG.md" },
        ],
      ]),
      [".changeset/release.md", "package.json", "packages/core/CHANGELOG.md"],
    );
    assert.throws(
      () => extractPullRequestFileNames([[{ filename: 1 }]]),
      /invalid pull request file list/,
    );
  });

  it("rejects unreadable or incomplete GitHub Contents API responses", () => {
    const content = Buffer.from("manifest");
    assert.deepEqual(
      decodeGitHubContentResponse(
        {
          encoding: "base64",
          content: content.toString("base64"),
          size: content.length,
        },
        "manifest.json",
        "head-sha",
      ),
      content,
    );

    assert.throws(
      () =>
        decodeGitHubContentResponse(
          { encoding: "none", content: "", size: 1_048_577 },
          "manifest.json",
          "head-sha",
        ),
      /GitHub returned unreadable file content/,
    );
    assert.throws(
      () =>
        decodeGitHubContentResponse(
          { encoding: "base64", content: "%%%", size: 3 },
          "manifest.json",
          "head-sha",
        ),
      /GitHub returned invalid base64 content/,
    );
    assert.throws(
      () =>
        decodeGitHubContentResponse(
          { encoding: "base64", content: "bWFuaWZlc3Q=", size: 99 },
          "manifest.json",
          "head-sha",
        ),
      /GitHub returned incomplete file content/,
    );
  });

  it("rejects pull request file lists at GitHub's 3,000-file cap", () => {
    const belowLimit = Array.from(
      { length: 2_999 },
      (_, index) => `file-${index}.txt`,
    ).join("\n");
    const atLimit = Array.from(
      { length: 3_000 },
      (_, index) => `file-${index}.txt`,
    ).join("\n");

    assert.equal(parseCompletePullRequestFiles(belowLimit).length, 2_999);
    assert.throws(
      () => parseCompletePullRequestFiles(atLimit),
      /pull request files API reached its 3,000-file limit/,
    );
  });

  it("runs both release verifier CLIs through the shared file request", () => {
    const files = [
      { filename: "packages/core/package.json", status: "modified" },
      { filename: ".changeset/core-fix.md", status: "added" },
      { filename: "packages/core/CHANGELOG.md", status: "modified" },
    ];
    const pages = JSON.stringify([[files[0], files[1]], [files[2]]]);
    const tempRoot = mkdtempSync(path.join(tmpdir(), "release-pr-files-"));
    const binDirectory = path.join(tempRoot, "bin");
    const callsPath = path.join(tempRoot, "gh-calls.txt");
    mkdirSync(binDirectory);
    const ghPath = path.join(binDirectory, "gh");
    writeFileSync(
      ghPath,
      `#!/bin/sh
printf '%s\\n' '---' "$@" >> "$GH_CALLS_FILE"
if [ "$#" -eq 4 ] && [ "$1" = "api" ] && [ "$2" = "--paginate" ] && [ "$3" = "--slurp" ] && [ "$4" = "$GH_EXPECTED_FILE_ENDPOINT" ]; then
  printf '%s' "$GH_FILE_PAGES"
elif [ "$#" -eq 2 ] && [ "$1" = "api" ] && [ "$2" = "$GH_EXPECTED_PR_ENDPOINT" ]; then
  printf '%s' "$GH_PULL_REQUEST"
else
  printf '%s\\n' 'unexpected gh arguments' >&2
  exit 1
fi
`,
    );
    chmodSync(ghPath, 0o755);

    const endpoint = "repos/BuilderIO/agent-native/pulls/8062/files";
    const pullRequestEndpoint = "repos/BuilderIO/agent-native/pulls/8062";
    const env = {
      ...process.env,
      PATH: `${binDirectory}${path.delimiter}${process.env.PATH ?? ""}`,
      REPO: "BuilderIO/agent-native",
      PR_NUMBER: "8062",
      GH_CALLS_FILE: callsPath,
      GH_EXPECTED_FILE_ENDPOINT: endpoint,
      GH_EXPECTED_PR_ENDPOINT: pullRequestEndpoint,
      GH_FILE_PAGES: pages,
      GH_PULL_REQUEST: JSON.stringify({ changed_files: files.length }),
    };

    const runCli = (script: string) =>
      execFileSync(
        process.execPath,
        ["--experimental-strip-types", path.resolve(script)],
        { cwd: process.cwd(), encoding: "utf8", env },
      );

    try {
      const packageOutput = runCli("scripts/list-release-pr-package-files.ts");
      assert.deepEqual(JSON.parse(packageOutput), [
        { filename: "packages/core/package.json", status: "modified" },
      ]);
      assert.deepEqual(readFileSync(callsPath, "utf8").trim().split("\n"), [
        "---",
        "api",
        "--paginate",
        "--slurp",
        endpoint,
      ]);

      writeFileSync(callsPath, "");
      assert.match(
        runCli("scripts/verify-release-package-files.ts"),
        /Verified 3 complete release PR file paths against the allowlist\./,
      );
      assert.deepEqual(readFileSync(callsPath, "utf8").trim().split("\n"), [
        "---",
        "api",
        "--paginate",
        "--slurp",
        endpoint,
        "---",
        "api",
        pullRequestEndpoint,
      ]);
    } finally {
      rmSync(tempRoot, { recursive: true, force: true });
    }

    assert.throws(
      () => parseReleasePullRequestPackageFiles([[{}]]),
      /invalid release PR file list/,
    );
    assert.throws(
      () => parseReleasePullRequestPackageFiles({ files: [] }),
      /invalid release PR file list/,
    );
  });

  it("verifies versionless manifests through the release guard CLI", () => {
    const file = "templates/community/qr/package.json";
    const files = JSON.stringify([[{ filename: file, status: "modified" }]]);
    const tempRoot = mkdtempSync(path.join(tmpdir(), "release-version-guard-"));
    const binDirectory = path.join(tempRoot, "bin");
    const callsPath = path.join(tempRoot, "gh-calls.txt");
    mkdirSync(binDirectory);
    const ghPath = path.join(binDirectory, "gh");
    writeFileSync(
      ghPath,
      `#!/bin/sh
printf '%s\\n' "$*" >> "$GH_CALLS_FILE"
if [ "$#" -eq 4 ] && [ "$1" = "api" ] && [ "$2" = "--paginate" ] && [ "$3" = "--slurp" ]; then
  printf '%s' "$GH_FILE_PAGES"
elif [ "$#" -eq 2 ] && [ "$1" = "api" ]; then
  case "$2" in
    *ref=base-sha)
      if [ "$GH_BASE_MANIFEST" = "__HTTP_404__" ]; then
        printf '%s\\n' 'gh: HTTP 404' >&2
        exit 1
      fi
      printf '%s' "$GH_BASE_MANIFEST"
      ;;
    *ref=head-sha) printf '%s' "$GH_HEAD_MANIFEST" ;;
    *) printf '%s\\n' 'unexpected gh endpoint' >&2; exit 1 ;;
  esac
else
  printf '%s\\n' 'unexpected gh arguments' >&2
  exit 1
fi
`,
    );
    chmodSync(ghPath, 0o755);

    const manifestResponse = (manifest: Record<string, unknown>) => {
      const content = Buffer.from(JSON.stringify(manifest));
      return JSON.stringify({
        encoding: "base64",
        content: content.toString("base64"),
        size: content.length,
      });
    };
    const env = {
      ...process.env,
      PATH: `${binDirectory}${path.delimiter}${process.env.PATH ?? ""}`,
      REPO: "BuilderIO/agent-native",
      PR_NUMBER: "8062",
      BASE_SHA: "base-sha",
      HEAD_SHA: "head-sha",
      GH_CALLS_FILE: callsPath,
      GH_FILE_PAGES: files,
      GH_BASE_MANIFEST: manifestResponse({ name: "qr" }),
      GH_HEAD_MANIFEST: manifestResponse({
        name: "qr",
        dependencies: { "@agent-native/core": "^0.217.0" },
      }),
    };

    const runCli = () =>
      execFileSync(
        process.execPath,
        [
          "--experimental-strip-types",
          path.resolve("scripts/verify-release-package-version-changes.ts"),
        ],
        { cwd: process.cwd(), encoding: "utf8", env },
      );

    try {
      assert.match(
        runCli(),
        /No forbidden promotion in 1 changed package.json file/,
      );
      assert.deepEqual(readFileSync(callsPath, "utf8").trim().split("\n"), [
        "api --paginate --slurp repos/BuilderIO/agent-native/pulls/8062/files",
        `api repos/BuilderIO/agent-native/contents/${file}?ref=base-sha`,
        `api repos/BuilderIO/agent-native/contents/${file}?ref=head-sha`,
      ]);

      writeFileSync(callsPath, "");
      env.GH_FILE_PAGES = JSON.stringify([
        [{ filename: "packages/core/package.json", status: "modified" }],
      ]);
      env.GH_BASE_MANIFEST = manifestResponse({
        name: "core",
        version: "0.216.0",
      });
      env.GH_HEAD_MANIFEST = manifestResponse({
        name: "core",
        version: "1.0.0",
      });
      assert.throws(runCli, (error: unknown) => {
        const commandError = error as { status?: number; stderr?: Buffer };
        assert.equal(commandError.status, 1);
        assert.match(
          String(commandError.stderr),
          /::error::This release PR contains a forbidden major promotion/,
        );
        return true;
      });

      env.GH_FILE_PAGES = files;
      env.GH_BASE_MANIFEST = "__HTTP_404__";
      env.GH_HEAD_MANIFEST = manifestResponse({ name: "qr" });
      assert.throws(runCli, (error: unknown) => {
        const commandError = error as { status?: number; stderr?: Buffer };
        assert.equal(commandError.status, 1);
        assert.match(
          String(commandError.stderr),
          /Could not verify package manifest versions/,
        );
        return true;
      });

      env.GH_BASE_MANIFEST = JSON.stringify({
        encoding: "base64",
        content: "%%%",
        size: 3,
      });
      assert.throws(runCli, (error: unknown) => {
        const commandError = error as { status?: number; stderr?: Buffer };
        assert.equal(commandError.status, 1);
        assert.match(
          String(commandError.stderr),
          /GitHub returned invalid base64 for/,
        );
        return true;
      });
    } finally {
      rmSync(tempRoot, { recursive: true, force: true });
    }
  });

  it("runs the community QR pin guard from the base commit before auto-merge", () => {
    const autoMergeTriggers = autoMergeWorkflow.on as Workflow;
    const workflowDispatch = autoMergeTriggers.workflow_dispatch as Workflow;
    const workflowDispatchInputs = workflowDispatch.inputs as Workflow;
    const autoMergeJobs = autoMergeWorkflow.jobs as Workflow;
    const autoMergeJob = autoMergeJobs["auto-merge"] as Workflow;
    const autoMergeSteps = autoMergeJob.steps as Workflow[];
    const checkout = autoMergeSteps.find(
      (step) =>
        step.uses ===
        "actions/checkout@34e114876b0b11c390a56381ad16ebd13914f8d5",
    );
    const releaseDiff = autoMergeSteps.find(
      (step) => step.name === "Verify release-only diff",
    );
    const qrPinGuard = autoMergeSteps.find(
      (step) => step.name === "Verify community QR template pins",
    );
    const releasePrContext = autoMergeSteps.find(
      (step) => step.name === "Verify release PR identity and event-bound SHAs",
    );
    const manualDispatcherGate = autoMergeSteps.find(
      (step) => step.name === "Verify release dispatch origin",
    );
    const majorPromotionGuard = autoMergeSteps.find(
      (step) => step.name === "Refuse unattended major promotions",
    );
    const requiredChecks = autoMergeSteps.find(
      (step) => step.name === "Wait for required release PR checks",
    );
    const mergeToken = autoMergeSteps.find(
      (step) => step.name === "Generate fresh merge token",
    );
    const releasePrRecheck = autoMergeSteps.find(
      (step) => step.name === "Revalidate release PR before merge",
    );
    const forceMerge = autoMergeSteps.find(
      (step) => step.name === "Force-merge with admin bypass",
    );

    for (const input of ["pull_request_number", "base_sha", "head_sha"]) {
      assert.equal((workflowDispatchInputs[input] as Workflow).required, true);
    }
    assert.deepEqual(autoMergeWorkflow.permissions, {
      actions: "read",
      checks: "read",
      contents: "read",
      "pull-requests": "read",
      statuses: "read",
    });
    assert.deepEqual(Object.keys(autoMergeWorkflow.on as Workflow), [
      "workflow_dispatch",
    ]);
    assert.match(String(autoMergeJob.if), /github\.ref == 'refs\/heads\/main'/);

    assert(checkout);
    assert.equal((checkout.with as Workflow).ref, "${{ github.sha }}");
    assert(manualDispatcherGate);
    assert.match(
      String(manualDispatcherGate.run),
      /DISPATCHED_COORDINATOR_RUN_ID/,
    );
    assert.match(String(manualDispatcherGate.run), /github-actions\[bot\]/);
    assert.match(
      String((manualDispatcherGate.env as Workflow).DISPATCH_ACTOR),
      /github\.triggering_actor/,
    );
    assert.match(
      String(manualDispatcherGate.run),
      /collaborators\/\$DISPATCH_ACTOR\/permission/,
    );
    assert.match(
      String(manualDispatcherGate.run),
      /dispatch_permission" != "admin"/,
    );
    assert(releasePrContext);
    assert.match(String(releasePrContext.run), /\.user\.login/);
    assert.match(
      String(releasePrContext.run),
      /\.head\.repo\.full_name == \$repo/,
    );
    assert.match(String(releasePrContext.run), /\.head\.sha == \$head/);
    assert.match(String(releasePrContext.run), /\.base\.ref == "main"/);
    const comparisonBase = autoMergeSteps.find(
      (step) => step.name === "Verify the release comparison base is on main",
    );
    assert(comparisonBase);
    assert.match(String(comparisonBase.run), /merge_base_commit\.sha/);
    assert(requiredChecks);
    assert.equal(requiredChecks.id, "required-checks");
    assert.match(
      String(requiredChecks.run),
      /release-required-checks\.ts wait "\$PR_NUMBER" "\$REPO"/,
    );
    assert.equal(
      (requiredChecks.env as Workflow).GH_TOKEN,
      "${{ github.token }}",
    );
    assert.equal(
      (requiredChecks.env as Workflow).GH_ACTIONS_TOKEN,
      "${{ github.token }}",
    );
    assert.equal(
      (requiredChecks.env as Workflow).RELEASE_EVENT_NAME,
      "${{ github.event_name }}",
    );
    assert.match(
      String((requiredChecks.env as Workflow).HEAD_SHA),
      /inputs\.head_sha/,
    );
    assert.match(
      String(requiredChecks.run),
      /coordinator_run_id=.*GITHUB_OUTPUT/,
    );
    assert.doesNotMatch(String(requiredChecks.run), /gh pr checks/);
    assert(mergeToken);
    assert(releaseDiff);
    assert.match(String(mergeToken.uses), /actions\/create-github-app-token/);
    assert(
      autoMergeSteps.indexOf(requiredChecks) <
        autoMergeSteps.indexOf(mergeToken),
    );
    assert(
      autoMergeSteps.indexOf(mergeToken) < autoMergeSteps.indexOf(releaseDiff),
    );
    for (const step of autoMergeSteps.slice(
      autoMergeSteps.indexOf(mergeToken) + 1,
    )) {
      const env = step.env as Workflow | undefined;
      if (env && "GH_TOKEN" in env) {
        assert.equal(env.GH_TOKEN, "${{ steps.merge-token.outputs.token }}");
      }
    }
    assert.equal(
      (releaseDiff.env as Workflow).GH_TOKEN,
      "${{ steps.merge-token.outputs.token }}",
    );
    assert.match(String(releaseDiff.run), /verify-release-package-files\.ts/);
    assert(majorPromotionGuard);
    assert.equal(
      majorPromotionGuard.run,
      "node --experimental-strip-types scripts/verify-release-package-version-changes.ts",
    );
    assert(
      autoMergeSteps.indexOf(releaseDiff) <
        autoMergeSteps.indexOf(majorPromotionGuard),
    );
    assert.match(
      String((majorPromotionGuard.env as Workflow).BASE_SHA),
      /inputs\.base_sha/,
    );
    assert.match(
      String((majorPromotionGuard.env as Workflow).HEAD_SHA),
      /inputs\.head_sha/,
    );
    assert.match(
      String((majorPromotionGuard.env as Workflow).PR_NUMBER),
      /inputs\.pull_request_number/,
    );
    assert(qrPinGuard);
    assert.equal(
      qrPinGuard.run,
      "node --experimental-strip-types scripts/verify-community-qr-release-pin.ts",
    );
    assert(releasePrRecheck);
    assert.equal(
      (releasePrRecheck.env as Workflow).GH_TOKEN,
      "${{ steps.merge-token.outputs.token }}",
    );
    assert.match(String(releasePrRecheck.run), /\.state == "open"/);
    assert.match(String(releasePrRecheck.run), /\.user\.login/);
    assert.match(
      String(releasePrRecheck.run),
      /\.head\.repo\.full_name == \$repo/,
    );
    assert.match(String(releasePrRecheck.run), /\.head\.sha == \$head/);
    assert.match(String(releasePrRecheck.run), /\.base\.ref == "main"/);
    assert.doesNotMatch(String(releasePrRecheck.run), /\.base\.sha ==/);
    assert.match(
      String(releasePrRecheck.run),
      /release-required-checks\.ts verify "\$PR_NUMBER" "\$REPO"/,
    );
    assert.match(
      String((releasePrRecheck.env as Workflow).EXPECTED_COORDINATOR_RUN_ID),
      /required-checks\.outputs\.coordinator_run_id/,
    );
    assert(forceMerge);
    assert.equal(
      (forceMerge.env as Workflow).GH_TOKEN,
      "${{ steps.merge-token.outputs.token }}",
    );
    // Main moves faster than validation finishes, so the validated head merges
    // onto the current main instead of folding main in and restarting checks.
    assert.doesNotMatch(String(forceMerge.run), /repos\/\$REPO\/merges/);
    assert.doesNotMatch(String(forceMerge.run), /branches\/main/);
    assert.match(String(forceMerge.run), /\.mergeable/);
    assert.match(String(forceMerge.run), /--match-head-commit "\$HEAD_SHA"/);
    assert.match(
      String(forceMerge.run),
      /release-required-checks\.ts verify "\$PR_NUMBER" "\$REPO"/,
    );
    assert.match(
      String((forceMerge.env as Workflow).EXPECTED_COORDINATOR_RUN_ID),
      /required-checks\.outputs\.coordinator_run_id/,
    );
    assert(
      String(forceMerge.run).indexOf("release-required-checks.ts verify") <
        String(forceMerge.run).indexOf("gh pr merge"),
    );
  });

  it("refuses to merge a release while an exact-head workflow is pending", () => {
    const head = "a".repeat(40);
    const check = {
      id: 1,
      name: "Fast tests",
      head_sha: head,
      status: "completed",
      conclusion: "success",
    };
    const checkPages = [{ total_count: 1, check_runs: [check] }];
    const run = { ...check, id: 2, name: "Release coordinator" };
    const workflows = (row: typeof run) => [
      { total_count: 1, workflow_runs: [row] },
    ];
    const status = { sha: head, state: "pending", total_count: 0 };
    assert.equal(
      evaluateExactReleaseHead(
        head,
        checkPages,
        workflows({
          ...run,
          status: "in_progress",
          conclusion: "",
        }),
        status,
      ).status,
      "pending",
    );
    assert.equal(
      evaluateExactReleaseHead(
        head,
        checkPages,
        workflows({
          ...run,
          conclusion: "failure",
        }),
        status,
      ).status,
      "failed",
    );
    assert.equal(
      evaluateExactReleaseHead(head, checkPages, workflows(run), status).status,
      "passed",
    );
    const neutral = [
      {
        total_count: 1,
        check_runs: [{ ...check, name: "Review Agent", conclusion: "neutral" }],
      },
    ];
    assert.equal(
      evaluateExactReleaseHead(head, neutral, workflows(run), status).status,
      "passed",
    );
    assert.equal(
      evaluateExactReleaseHead(head, checkPages, workflows(run), {
        ...status,
        total_count: 1,
      }).status,
      "pending",
    );
    assert.throws(
      () =>
        evaluateExactReleaseHead(
          head,
          checkPages,
          workflows({
            ...run,
            head_sha: "b".repeat(40),
          }),
          status,
        ),
      /wrong release head/,
    );
    assert.throws(
      () =>
        evaluateExactReleaseHead(
          head,
          checkPages,
          [
            {
              total_count: 2,
              workflow_runs: [run],
            },
          ],
          status,
        ),
      /incomplete/,
    );
  });

  it("retries a shifting exact-head inventory before declaring release checks green", async () => {
    const head = "b".repeat(40);
    const check = {
      id: 3,
      name: "Fast tests",
      head_sha: head,
      status: "completed",
      conclusion: "success",
    };
    const runs = [{ total_count: 0, workflow_runs: [] }];
    const status = { sha: head, state: "pending", total_count: 0 };
    let reads = 0;
    await waitForRequiredChecks({
      readRequiredContexts: async () => ["Fast tests"],
      readStatuses: async () => [{ name: "Fast tests", bucket: "pass" }],
      readExactHead: async () => {
        reads += 1;
        const checks = [{ total_count: 1, check_runs: [check] }];
        if (reads === 1) checks.push({ total_count: 2, check_runs: [] });
        return evaluateExactReleaseHead(head, checks, runs, status);
      },
      sleep: async () => undefined,
      readRetryDelaysMs: [1],
    });
    assert.equal(reads, 2);
  });

  describe("force-merge step against a main that moved", () => {
    const forceMergeRun = String(
      (
        ((autoMergeWorkflow.jobs as Workflow)["auto-merge"] as Workflow)
          .steps as Workflow[]
      ).find((step) => step.name === "Force-merge with admin bypass")?.run,
    );

    function runForceMerge(mergeableAnswers: string[]) {
      const tempRoot = mkdtempSync(path.join(tmpdir(), "release-force-merge-"));
      const binDirectory = path.join(tempRoot, "bin");
      const callsPath = path.join(tempRoot, "calls.txt");
      const mergeableCountPath = path.join(tempRoot, "mergeable-count.txt");
      mkdirSync(binDirectory);
      // `gh` answers the live PR read and records every other call; `node` and
      // `sleep` stand in for the required-checks verifier and the poll delay.
      writeFileSync(
        path.join(binDirectory, "gh"),
        `#!/bin/sh
echo "$@" >> "$CALLS_FILE"
case "$1" in
  api)
    case " $* " in
      *" --jq .mergeable "*)
        n=0
        if [ -f "$MERGEABLE_COUNT_FILE" ]; then n=$(cat "$MERGEABLE_COUNT_FILE"); fi
        n=$((n + 1))
        printf '%s' "$n" > "$MERGEABLE_COUNT_FILE"
        printf '%s\\n' "$(printf '%s' "$MERGEABLE_ANSWERS" | cut -d, -f"$n")"
        ;;
      *)
        printf '%s' '{"state":"open","draft":false,"user":{"login":"builder-io-integration[bot]"},"head":{"ref":"changeset-release/main","sha":"head-sha","repo":{"full_name":"BuilderIO/agent-native"}},"base":{"ref":"main","sha":"old-base","repo":{"full_name":"BuilderIO/agent-native"}}}'
        ;;
    esac
    ;;
  pr) exit 0 ;;
  *) exit 1 ;;
esac
`,
      );
      writeFileSync(path.join(binDirectory, "node"), "#!/bin/sh\nexit 0\n");
      writeFileSync(path.join(binDirectory, "sleep"), "#!/bin/sh\nexit 0\n");
      for (const name of ["gh", "node", "sleep"]) {
        chmodSync(path.join(binDirectory, name), 0o755);
      }
      try {
        const result = spawnSync("bash", ["-e", "-c", forceMergeRun], {
          encoding: "utf8",
          env: {
            ...process.env,
            PATH: `${binDirectory}${path.delimiter}${process.env.PATH ?? ""}`,
            CALLS_FILE: callsPath,
            MERGEABLE_COUNT_FILE: mergeableCountPath,
            MERGEABLE_ANSWERS: mergeableAnswers.join(","),
            REPO: "BuilderIO/agent-native",
            PR_NUMBER: "8421",
            BASE_SHA: "old-base",
            HEAD_SHA: "head-sha",
          },
        });
        const calls = readFileSync(callsPath, "utf8");
        return { result, calls };
      } finally {
        rmSync(tempRoot, { recursive: true, force: true });
      }
    }

    it("merges the validated head onto the current main and never folds main in", () => {
      const { result, calls } = runForceMerge(["true"]);

      assert.equal(result.status, 0, result.stderr);
      assert.match(
        calls,
        /pr merge 8421 --repo BuilderIO\/agent-native --admin --squash --match-head-commit head-sha/,
      );
      assert.doesNotMatch(calls, /\/merges/);
    });

    it("waits for GitHub to compute mergeability before merging", () => {
      const { result, calls } = runForceMerge(["null", "null", "true"]);

      assert.equal(result.status, 0, result.stderr);
      assert.match(calls, /--match-head-commit head-sha/);
    });

    it("refuses to merge a release PR that conflicts with main", () => {
      const { result, calls } = runForceMerge(["false"]);

      assert.equal(result.status, 1);
      assert.match(result.stderr, /does not merge cleanly onto main/);
      assert.doesNotMatch(calls, /pr merge/);
    });

    it("refuses to merge when GitHub never reports mergeability", () => {
      const { result, calls } = runForceMerge(Array(12).fill("null"));

      assert.equal(result.status, 1);
      assert.match(result.stderr, /mergeable=null/);
      assert.doesNotMatch(calls, /pr merge/);
    });
  });

  describe("staged dist-tag promotion", () => {
    const publishPackage = (
      name: string,
      packageJson: Record<string, unknown> = {},
    ) => ({
      dir: `packages/${name}`,
      name: `@agent-native/${name}`,
      version: "1.0.0",
      packageJson: {
        name: `@agent-native/${name}`,
        version: "1.0.0",
        ...packageJson,
      },
    });

    it("counts dependencies and peers, but not devDependencies, as needed on install", () => {
      const toolkit = publishPackage("toolkit", {
        dependencies: { "@agent-native/design-system": "^1.0.0" },
        optionalDependencies: { "@agent-native/otel": "^1.0.0" },
        peerDependencies: { "@agent-native/core": ">=1.0.0-0" },
        devDependencies: { "@agent-native/skills": "^1.0.0" },
      });

      assert.deepEqual(installDependencyNames(toolkit).sort(), [
        "@agent-native/core",
        "@agent-native/design-system",
        "@agent-native/otel",
      ]);
    });

    it("moves dependencies first and holds back everything that needs a package that did not move", async () => {
      const core = publishPackage("core");
      const toolkit = publishPackage("toolkit", {
        dependencies: { "@agent-native/design-system": "^1.0.0" },
        peerDependencies: { "@agent-native/core": ">=1.0.0-0" },
      });
      const dispatchPackage = publishPackage("dispatch", {
        dependencies: { "@agent-native/toolkit": "^1.0.0" },
      });
      const otel = publishPackage("otel", {
        peerDependencies: { "@agent-native/core": ">=1.0.0-0" },
      });
      const moves: string[] = [];

      const result = await promoteDistTags(
        [core, toolkit, dispatchPackage, otel],
        new Set(["@agent-native/design-system"]),
        async (pkg) => {
          moves.push(pkg.name);
        },
      );

      assert.deepEqual(moves, ["@agent-native/core", "@agent-native/otel"]);
      assert.deepEqual(result.moved, [core, otel]);
      assert.deepEqual(
        result.failures.map(({ pkg }) => pkg.name),
        ["@agent-native/toolkit", "@agent-native/dispatch"],
      );
      assert.match(
        String(result.failures[0]?.error),
        /needs @agent-native\/design-system/,
      );
    });

    it("holds back the dependents of a package whose own tag move fails", async () => {
      const core = publishPackage("core");
      const otel = publishPackage("otel", {
        peerDependencies: { "@agent-native/core": ">=1.0.0-0" },
      });
      const skills = publishPackage("skills");
      const moves: string[] = [];

      const result = await promoteDistTags(
        [core, otel, skills],
        new Set(),
        async (pkg) => {
          if (pkg.name === "@agent-native/core") {
            throw new Error("npm refused the move");
          }
          moves.push(pkg.name);
        },
      );

      assert.deepEqual(moves, ["@agent-native/skills"]);
      assert.deepEqual(
        result.failures.map(({ pkg, error }) => [pkg.name, String(error)]),
        [
          ["@agent-native/core", "Error: npm refused the move"],
          [
            "@agent-native/otel",
            "Error: @agent-native/otel@1.0.0 is not moved to latest because it needs @agent-native/core, which did not move",
          ],
        ],
      );
    });

    it("moves a tag forward, skips one already set, and refuses to move one backwards", () => {
      const core = publishPackage("core");
      const time = {
        "0.9.0": "2026-11-01T00:00:00.000Z",
        "1.0.0": "2026-11-02T00:00:00.000Z",
        "1.1.0": "2026-11-03T00:00:00.000Z",
      };

      assert.equal(
        planDistTagMove(core, "dev-x", { "dist-tags": {}, time }),
        "move",
      );
      assert.equal(
        planDistTagMove(core, "latest", {
          "dist-tags": { latest: "0.9.0" },
          time,
        }),
        "move",
      );
      assert.equal(
        planDistTagMove(core, "latest", {
          "dist-tags": { latest: "1.0.0" },
          time,
        }),
        "already-set",
      );
      assert.throws(
        () =>
          planDistTagMove(core, "latest", {
            "dist-tags": { latest: "1.1.0" },
            time,
          }),
        /superseded/,
      );
      assert.throws(
        () =>
          planDistTagMove(core, "latest", {
            "dist-tags": { latest: "0.9.0" },
            time: { "0.9.0": time["0.9.0"] },
          }),
        /no publish time/,
      );
    });

    it("waits for every package and reports each one that never settles", async () => {
      const core = publishPackage("core");
      const toolkit = publishPackage("toolkit");
      const otel = publishPackage("otel");
      const checked: string[] = [];

      const result = await waitForEach([core, toolkit, otel], async (pkg) => {
        checked.push(pkg.name);
        if (pkg.name === "@agent-native/toolkit") {
          throw new Error("toolkit is not fetchable");
        }
      });

      assert.deepEqual(checked.sort(), [
        "@agent-native/core",
        "@agent-native/otel",
        "@agent-native/toolkit",
      ]);
      assert.deepEqual(result.packages, [core, otel]);
      assert.deepEqual(
        result.failures.map(({ pkg, error }) => [pkg.name, String(error)]),
        [["@agent-native/toolkit", "Error: toolkit is not fetchable"]],
      );
    });

    it("requires an npm that can move dist-tags over OIDC", () => {
      assert.equal(supportsTrustedDistTag("11.19.1\n"), false);
      assert.equal(supportsTrustedDistTag("11.21.0"), true);
      assert.equal(supportsTrustedDistTag("12.1.4"), false);
      assert.equal(supportsTrustedDistTag("12.2.0"), true);
      assert.equal(supportsTrustedDistTag("13.0.0"), true);
      assert.throws(
        () => supportsTrustedDistTag("not a version"),
        /Unrecognized/,
      );
    });

    it("retries only registry errors that a retry can change", () => {
      assert.equal(isTransientRegistryError("npm error code E503"), true);
      assert.equal(isTransientRegistryError("npm error code ECONNRESET"), true);
      assert.equal(isTransientRegistryError("npm error code E403"), false);
      assert.equal(isTransientRegistryError("npm error code EOTP"), false);
    });

    it("installs that npm before every job that runs the publisher", () => {
      for (const jobName of [
        "publish-nightly",
        "publish-dev-snapshot",
        "release",
      ]) {
        const steps = (jobs[jobName] as Workflow).steps as Workflow[];
        const install = steps.findIndex(
          (step) => step.name === "Install npm with trusted dist-tag support",
        );
        const publish = steps.findIndex((step) =>
          `${step.run ?? ""}${(step.with as Workflow | undefined)?.publish ?? ""}`.includes(
            "scripts/changeset-publish-sequential.ts",
          ),
        );
        assert.ok(install >= 0, `${jobName} installs npm`);
        assert.ok(
          install < publish,
          `${jobName} installs npm before publishing`,
        );
        const version = /npm@(\d+\.\d+\.\d+)/.exec(
          String(steps[install]?.run),
        )?.[1];
        assert.ok(
          version && supportsTrustedDistTag(version),
          `${jobName} npm ${version}`,
        );
      }
    });

    it("sends the workspace every package version it pins", () => {
      const notifyRun = (
        (jobs["notify-downstream"] as Workflow).steps as Workflow[]
      )
        .map((step) => String(step.run ?? ""))
        .join("\n");
      for (const field of [
        "core_version",
        "dispatch_version",
        "toolkit_version",
        "agentkit_version",
        "otel_version",
      ]) {
        assert.match(notifyRun, new RegExp(`${field}:\\$`));
      }
    });
  });

  describe("dev snapshot publishing", () => {
    const devSnapshot = jobs["publish-dev-snapshot"] as Workflow;

    it("exposes an optional devTag dispatch input, empty by default", () => {
      assert.deepEqual(inputs.devTag, {
        description:
          "Dev snapshot: publish a testable version from this branch under npm dist-tag dev-<value> (leave empty for a normal stable dispatch)",
        required: false,
        type: "string",
        default: "",
      });
    });

    it("exposes a Beta-only snapshot input, empty by default", () => {
      assert.deepEqual(inputs.betaTag, {
        description:
          "Beta-only snapshot identifier (lowercase letters, digits, and hyphens): publish under dev-<value> and rebuild Beta Workspace without stable publication or production deploys",
        required: false,
        type: "string",
        default: "",
      });
    });

    it("runs on a manual dispatch with either snapshot input", () => {
      assert(devSnapshot);
      assert.match(
        String(devSnapshot.if),
        /github\.event_name == 'workflow_dispatch'/,
      );
      assert.match(String(devSnapshot.if), /inputs\.devTag != ''/);
      assert.match(String(devSnapshot.if), /inputs\.betaTag != ''/);
      assert.doesNotMatch(String(devSnapshot.if), /needs\.verify-stable-merge/);
      assert.equal(devSnapshot.needs, undefined);

      const conflictingInputs = (devSnapshot.steps as Workflow[]).find(
        (step) => step.name === "Reject conflicting snapshot inputs",
      );
      assert(conflictingInputs);
      assert.equal(
        conflictingInputs.if,
        "${{ inputs.betaTag != '' && inputs.devTag != '' }}",
      );

      const betaTagValidation = (devSnapshot.steps as Workflow[]).find(
        (step) => step.name === "Validate Beta snapshot tag casing",
      );
      assert(betaTagValidation);
      assert.equal(betaTagValidation.if, "${{ inputs.betaTag != '' }}");
      assert.equal(
        (betaTagValidation.env as Workflow).DEV_TAG,
        "${{ inputs.betaTag }}",
      );
      assert.match(
        String(betaTagValidation.run),
        /Beta snapshot tags must be lowercase/,
      );
    });

    it("is not gated to main and does not depend on verify-stable-merge", () => {
      assert.equal(workflow.on, trigger);
      assert.doesNotMatch(JSON.stringify(devSnapshot), /branches/);
    });

    it("validates the tag and synthesizes a changeset before versioning", () => {
      const steps = devSnapshot.steps as Workflow[];
      const prepare = steps.find(
        (step) => step.name === "Validate dev tag and prepare a changeset",
      );
      assert(prepare);
      assert.match(String(prepare.run), /prepare-dev-snapshot\.ts/);
      assert.equal(
        (prepare.env as Workflow).DEV_TAG,
        "${{ inputs.betaTag || inputs.devTag }}",
      );

      const prepareIndex = steps.indexOf(prepare);
      const version = steps.find(
        (step) => step.name === "Create dev snapshot versions",
      );
      assert(version);
      assert.equal(
        (version.env as Workflow).DEV_TAG,
        "${{ steps.snapshot_tag.outputs.value }}",
      );

      assert.match(
        String(version.run),
        /changeset version --snapshot "\$DEV_TAG"/,
      );

      const versionIndex = steps.indexOf(version);
      assert(prepareIndex < versionIndex);
    });

    it("publishes under a dev-prefixed dist-tag via the sequential publisher", () => {
      const steps = devSnapshot.steps as Workflow[];
      const publish = steps.find(
        (step) => step.name === "Publish dev snapshot packages sequentially",
      );
      assert(publish);
      assert.equal(publish.id, "publish");
      assert.equal(
        (publish.env as Workflow).AGENT_NATIVE_NPM_DIST_TAG,
        "dev-${{ steps.snapshot_tag.outputs.value }}",
      );
      assert.equal(publish.run, "node scripts/changeset-publish-sequential.ts");
    });

    it("requires new Core and Dispatch versions before a Beta publish", () => {
      const steps = devSnapshot.steps as Workflow[];
      const preflight = steps.find(
        (step) => step.name === "Require Core and Dispatch in Beta snapshot",
      );
      const versionIndex = steps.findIndex(
        (step) => step.name === "Create dev snapshot versions",
      );
      const publishIndex = steps.findIndex(
        (step) => step.name === "Publish dev snapshot packages sequentially",
      );
      assert(preflight);
      assert.equal(preflight.if, "${{ inputs.betaTag != '' }}");
      assert.match(String(preflight.run), /for package in core dispatch/);
      assert.match(String(preflight.run), /git show "HEAD:\$manifest"/);
      assert.match(String(preflight.run), /Beta snapshot must include a new/);
      assert.ok(versionIndex >= 0, "snapshot versioning step exists");
      assert(versionIndex < steps.indexOf(preflight));
      assert(steps.indexOf(preflight) < publishIndex);
    });

    it("reuses the npm-publish environment for OIDC trusted publishing", () => {
      assert.equal(devSnapshot.environment, "npm-publish");
      assert.deepEqual(devSnapshot.permissions, {
        contents: "read",
        "id-token": "write",
      });
    });

    it("summarizes using the publish step's actual output, not a directory scan", () => {
      const steps = devSnapshot.steps as Workflow[];
      const summary = steps.find(
        (step) => step.name === "Summarize dev snapshot publish",
      );
      assert(summary);
      assert.equal(
        (summary.env as Workflow).PUBLISHED_PACKAGES,
        "${{ steps.publish.outputs.published-packages }}",
      );
      assert.doesNotMatch(
        String(summary.run),
        /readdir|ls packages|find packages/,
      );
    });

    it("queues Beta and dev snapshots through one tag lock", () => {
      const concurrency = workflow.concurrency as Workflow;
      const group = String(concurrency.group);
      const snapshotGroup = group.split(" || format(")[0];
      assert.equal(concurrency.queue, "max");
      assert.match(group, /inputs\.betaTag \|\| inputs\.devTag/);
      assert.match(
        snapshotGroup,
        /format\('\{0\}-snapshot-dev', github\.workflow\)/,
      );
      assert.doesNotMatch(snapshotGroup, /format\('\{0\}-snapshot-dev-\{1\}'/);
      assert.doesNotMatch(snapshotGroup, /github\.ref/);
      assert.match(
        group,
        /format\('\{0\}-\{1\}-\{2\}', github\.workflow, github\.ref/,
      );
      assert.doesNotMatch(group, /format\('beta-\{0\}'/);
      assert.match(group, /stable-preparation/);
      assert.match(group, /stable-publication/);
    });

    it("gates the stable release job off when devTag is set", () => {
      const release = jobs.release as Workflow;
      assert.match(String(release.if), /!inputs\.devTag/);
      assert.match(String(release.if), /!inputs\.betaTag/);
    });

    it("excludes dev snapshot dispatches from downstream notification", () => {
      const notify = jobs["notify-downstream"] as Workflow;
      assert.match(String(notify.if), /!inputs\.devTag/);
      assert.match(String(notify.if), /!inputs\.betaTag/);
    });

    it("requests the existing Beta-only Workspace rebuild after verifying fresh package tags", () => {
      const steps = devSnapshot.steps as Workflow[];
      const token = steps.find(
        (step) =>
          step.name === "Generate Builder Workspace Beta workflow token",
      );
      assert(token);
      assert.equal(token.if, "${{ inputs.betaTag != '' }}");
      assert.equal((token.with as Workflow)["permission-contents"], "write");

      const betaDispatch = steps.find(
        (step) => step.name === "Request Beta-only Builder Workspace rebuild",
      );
      assert(betaDispatch);
      assert.equal(betaDispatch.if, "${{ inputs.betaTag != '' }}");
      const buildIndex = steps.findIndex(
        (step) => step.name === "Build all packages",
      );
      const publishIndex = steps.findIndex(
        (step) => step.name === "Publish dev snapshot packages sequentially",
      );
      const tokenIndex = steps.indexOf(token);
      const dispatchIndex = steps.indexOf(betaDispatch);
      assert.ok(buildIndex >= 0, "package build step exists");
      assert.ok(publishIndex >= 0, "snapshot publication step exists");
      assert(buildIndex < publishIndex);
      assert(publishIndex < tokenIndex);
      assert(tokenIndex < dispatchIndex);
      assert.match(
        String(betaDispatch.run),
        /@agent-native\/core @agent-native\/dispatch/,
      );
      assert.match(String(betaDispatch.run), /npm view/);
      assert.match(String(betaDispatch.run), /dev-\$DEV_TAG/);
      assert.match(
        String(betaDispatch.run),
        /event_type:"agent-native-beta-published"/,
      );
      assert.match(String(betaDispatch.run), /dispatch_dist_tag:\$tag/);
      assert.match(
        String(betaDispatch.run),
        /builder-agent-native-workspace\/dispatches/,
      );
      assert.doesNotMatch(
        String(betaDispatch.run),
        /release-everything|deploy-production/,
      );
    });
  });
});
