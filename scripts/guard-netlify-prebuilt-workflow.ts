import { existsSync, readdirSync, readFileSync } from "node:fs";

import { parse } from "yaml";

import { previewEligibleSiteNames } from "./netlify-pr-preview-targets.ts";

const reusablePath = ".github/workflows/deploy-netlify-prebuilt.yml";
const clipsNetlifyPath = "templates/clips/netlify.toml";
const crmNetlifyPath = "templates/crm/netlify.toml";
const chatNetlifyPath = "templates/chat/netlify.toml";
const productionPath = ".github/workflows/deploy-production-sites-prebuilt.yml";
const betaPath = ".github/workflows/deploy-beta-sites-prebuilt.yml";
const pullRequestPath = ".github/workflows/deploy-netlify-pr-previews.yml";
const previewSweepPath = ".github/workflows/sweep-netlify-pr-previews.yml";
const docsProductionPath = ".github/workflows/deploy-docs-production.yml";
const manageProductionPath = ".github/workflows/manage-production-sites.yml";
const promotePath = ".github/workflows/promote-netlify-deploy.yml";

// promote /restore locks the site, and prebuilt unlock/upload is not atomic;
// the reusable production, manager, and promote jobs must share one queue.
// The fleet caller keeps a distinct wrapper queue so it cannot deadlock on its
// reusable child while that child waits for the canonical production queue.
export const PRODUCTION_SITE_GROUP =
  "agent-native-production-site-${{ matrix.site }}";
export const PRODUCTION_MAPPED_SITE_GROUP =
  "${{ (matrix.site == 'design' || matrix.site == 'slides') && 'agent-native-production-site-design-slides' || format('agent-native-production-site-{0}', matrix.site) }}";
export const PRODUCTION_FLEET_CHILD_GROUP =
  "agent-native-production-fleet-child-${{ matrix.site }}";
export const PUBLISHED_CACHE_PURGE_CONDITION =
  "(inputs.target == 'production' || inputs.target == 'beta') && inputs.deploy && steps.deploy.outputs.deploy_id != '' && inputs.deploy_mode == 'production' && (inputs.target != 'beta' || steps.beta_freshness.outputs.current == 'true') && success()";

const reusable = readFileSync(reusablePath, "utf8");
const clipsNetlify = readFileSync(clipsNetlifyPath, "utf8");
const crmNetlify = readFileSync(crmNetlifyPath, "utf8");
const chatNetlify = readFileSync(chatNetlifyPath, "utf8");
const production = readFileSync(productionPath, "utf8");
const beta = readFileSync(betaPath, "utf8");
const pullRequest = readFileSync(pullRequestPath, "utf8");
const docsProduction = readFileSync(docsProductionPath, "utf8");
const manageProduction = readFileSync(manageProductionPath, "utf8");
const promote = readFileSync(promotePath, "utf8");
const previewSweep = existsSync(previewSweepPath)
  ? readFileSync(previewSweepPath, "utf8")
  : "";

const issues: string[] = [];
const parsedWorkflows = new Map<string, Record<string, unknown>>();

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

const githubScript = (job: Record<string, unknown>): string => {
  const step = (Array.isArray(job.steps) ? job.steps : [])
    .map(asRecord)
    .find((candidate) => {
      const script = asRecord(candidate?.with)?.script;
      return (
        typeof script === "string" &&
        script.includes("github.rest.repos.createDeployment")
      );
    });
  return String(asRecord(step?.with)?.script ?? "");
};

const callOptions = (script: string, call: string): string => {
  const start = script.indexOf(`github.rest.repos.${call}({`);
  if (start < 0) return "";
  const bodyStart = start + `github.rest.repos.${call}({`.length;
  let depth = 1;
  for (let index = bodyStart; index < script.length; index += 1) {
    if (script[index] === "{") depth += 1;
    if (script[index] === "}") depth -= 1;
    if (depth === 0) return script.slice(bodyStart, index);
  }
  return "";
};

export function validateReusableWorkflowConcurrency(
  workflow: Record<string, unknown>,
): string[] {
  const concurrency = asRecord(workflow.concurrency);
  const group = concurrency?.group;
  if (
    typeof group !== "string" ||
    !group.includes("inputs.caller") ||
    !group.includes("netlify-prebuilt-child") ||
    !group.includes("netlify-prebuilt-preview-{0}-{1}") ||
    !group.includes("netlify-prebuilt-beta-direct") ||
    !group.includes("agent-native-release-migrations") ||
    !group.includes("inputs.target") ||
    !group.includes("inputs.site") ||
    !group.includes("agent-native-production-site") ||
    !group.includes("agent-native-production-site-design-slides") ||
    !group.includes("inputs.site == 'chat'") ||
    !group.includes("!inputs.deploy") ||
    !group.includes("inputs.deploy_mode != 'production'") ||
    !group.includes("github.event_name") ||
    concurrency?.["cancel-in-progress"] !== false ||
    concurrency?.queue !== "max"
  ) {
    return [
      "reusable Netlify workflow must queue all site publishers and isolate direct beta dispatches",
    ];
  }
  return [];
}

export function validateReusableWorkflowPermissions(
  workflow: Record<string, unknown>,
): string[] {
  const permissions = asRecord(workflow.permissions);
  if (
    permissions?.contents !== "read" ||
    Object.keys(permissions ?? {}).some(
      (permission) => permission !== "contents",
    )
  ) {
    return [
      `${reusablePath} must declare only contents: read for the reusable deploy job`,
    ];
  }
  return [];
}

export function validateReusableCallerPermissions(
  workflow: Record<string, unknown>,
  path: string,
): string[] {
  const issues: string[] = [];
  const workflowPermissions = asRecord(workflow.permissions);
  for (const [jobName, value] of Object.entries(
    asRecord(workflow.jobs) ?? {},
  )) {
    const job = asRecord(value);
    if (job?.uses !== `./${reusablePath}`) continue;
    if (asRecord(job.with)?.target === "preview" && path !== pullRequestPath) {
      issues.push(
        `${path} ${jobName} must not call the PR preview target outside ${pullRequestPath}`,
      );
    }
    const permissions = asRecord(job.permissions) ?? workflowPermissions;
    if (
      !permissions ||
      (permissions.contents !== "read" && permissions.contents !== "write")
    ) {
      issues.push(
        `${path} ${jobName} reusable deploy job must explicitly retain contents access`,
      );
    }
  }
  return issues;
}

export function validateReusablePreviewRecordPlacement(
  workflow: Record<string, unknown>,
): string[] {
  const deploy = asRecord(asRecord(workflow.jobs)?.deploy);
  const steps = Array.isArray(deploy?.steps) ? deploy.steps.map(asRecord) : [];
  const scripts = steps
    .map((step) => String(asRecord(step?.with)?.script ?? ""))
    .join("\n");
  const stepIndex = (name: string) =>
    steps.findIndex((step) => step?.name === name);
  const recordIndex = stepIndex("Prepare the trusted PR preview deploy record");
  const previewSmokeIndex = stepIndex("Smoke-test the uploaded PR preview");
  const docsSmokeIndex = stepIndex("Smoke-test the static docs deploy");
  const sourceIndex = stepIndex("Validate the source revision");
  const trustedPreviewBuildIndex = stepIndex(
    "Build trusted preview Functions for the PR artifact",
  );
  if (
    recordIndex < 0 ||
    previewSmokeIndex < 0 ||
    docsSmokeIndex < 0 ||
    recordIndex <= Math.max(previewSmokeIndex, docsSmokeIndex) ||
    sourceIndex < 0 ||
    trustedPreviewBuildIndex <= sourceIndex ||
    scripts.includes("github.rest.pulls.get")
  ) {
    return [
      `${reusablePath} must keep PR API reads in the caller and publish records only after smoke checks`,
    ];
  }
  return [];
}

export function validatePublishedCachePurgeCondition(
  ifValue: unknown,
): string[] {
  const normalized =
    typeof ifValue === "string" ? ifValue.trim().replace(/\s+/g, " ") : "";
  if (normalized !== PUBLISHED_CACHE_PURGE_CONDITION) {
    return [
      `${reusablePath} published cache purge must run only after a successful beta or production deploy`,
    ];
  }
  return [];
}

export function validateProductionSiteConcurrency(workflows: {
  production: Record<string, unknown>;
  manage: Record<string, unknown>;
  promote: Record<string, unknown>;
}): string[] {
  const issues: string[] = [];
  const jobs = (workflow: Record<string, unknown>) => asRecord(workflow.jobs);
  const jobConcurrency = (workflow: Record<string, unknown>, jobName: string) =>
    asRecord(asRecord(jobs(workflow)?.[jobName])?.concurrency);

  for (const [path, workflow, jobName, expectedGroup] of [
    [
      productionPath,
      workflows.production,
      "deploy",
      PRODUCTION_FLEET_CHILD_GROUP,
    ],
    [
      manageProductionPath,
      workflows.manage,
      "manage",
      PRODUCTION_MAPPED_SITE_GROUP,
    ],
    [promotePath, workflows.promote, "promote", PRODUCTION_MAPPED_SITE_GROUP],
  ] as const) {
    const concurrency = jobConcurrency(workflow, jobName);
    const group = concurrency?.group;
    const normalizedGroup =
      typeof group === "string" ? group.trim().replace(/\s+/g, " ") : group;
    if (normalizedGroup !== expectedGroup) {
      issues.push(
        `${path} ${jobName} job concurrency.group must equal ${expectedGroup}`,
      );
    }
    if (concurrency?.["cancel-in-progress"] !== false) {
      issues.push(
        `${path} ${jobName} job concurrency.cancel-in-progress must be false`,
      );
    }
    if (concurrency?.queue !== "max") {
      issues.push(`${path} ${jobName} job concurrency.queue must be max`);
    }
  }

  return issues;
}

function validateCleanupPreflight(
  jobs: Record<string, unknown> | null,
): string[] {
  const preflight = asRecord(jobs?.["cleanup-preflight"]);
  const preflightPermissions = asRecord(preflight?.permissions);
  const preflightSteps = Array.isArray(preflight?.steps)
    ? preflight.steps.map(asRecord)
    : [];
  const checkStep = preflightSteps.find((step) => step?.id === "check");
  const checkScript = String(asRecord(checkStep?.with)?.script ?? "");
  const cleanup = asRecord(jobs?.cleanup);
  const cleanupIf = String(cleanup?.if ?? "");
  const eligibleSitesMatch = /const eligibleSites = (\[[^\]]+\]);/.exec(
    checkScript,
  );
  let eligibleSitesJson = "";
  try {
    eligibleSitesJson = JSON.stringify(
      JSON.parse(eligibleSitesMatch?.[1] ?? "null"),
    );
  } catch {
    eligibleSitesJson = "";
  }
  const issues: string[] = [];
  if (
    !preflight ||
    preflight["runs-on"] !== "ubuntu-latest" ||
    !String(preflight.if ?? "").includes("github.event.action == 'closed'") ||
    !String(preflight.if ?? "").includes(
      "github.event.pull_request.head.repo.full_name == github.repository",
    ) ||
    preflightPermissions?.actions !== "read" ||
    preflightPermissions.deployments !== "read" ||
    preflightPermissions.issues !== "read" ||
    Object.keys(preflightPermissions).some(
      (permission) =>
        !["actions", "deployments", "issues"].includes(permission),
    ) ||
    asRecord(preflight.outputs)?.has_preview !==
      "${{ steps.check.outputs.has_preview }}" ||
    eligibleSitesJson !== JSON.stringify(previewEligibleSiteNames()) ||
    !checkScript.includes("github.rest.repos.listDeployments") ||
    !checkScript.includes("github.rest.issues.listComments") ||
    !checkScript.includes("github.rest.actions.listWorkflowRuns") ||
    !checkScript.includes("created: `>=${recentSince}`")
  ) {
    issues.push(
      `${pullRequestPath} cleanup-preflight must run with read-only permissions and check deployments, comments, and active preview runs for every eligible site`,
    );
  }
  if (
    !Array.isArray(cleanup?.needs) ||
    !cleanup.needs.includes("cleanup-preflight") ||
    !cleanupIf.includes("!cancelled()") ||
    !cleanupIf.includes("needs.cleanup-preflight.result != 'cancelled'") ||
    !cleanupIf.includes("needs.cleanup-preflight.result != 'success'") ||
    !cleanupIf.includes("needs.cleanup-preflight.outputs.has_preview == 'true'")
  ) {
    issues.push(
      `${pullRequestPath} cleanup must depend on cleanup-preflight and fail open when preflight does not report has_preview == false`,
    );
  }
  return issues;
}

export function validateNetlifyPrPreviewSweep(
  workflow: Record<string, unknown> | undefined,
): string[] {
  const triggers = asRecord(workflow?.on);
  const steps =
    (asRecord(asRecord(workflow?.jobs)?.sweep)?.steps as
      | Array<Record<string, unknown>>
      | undefined) ?? [];
  const sweeps = steps.some((step) =>
    String(step.run ?? "").includes(
      "scripts/cleanup-netlify-pr-previews.ts --sweep-closed",
    ),
  );
  return Array.isArray(triggers?.schedule) && sweeps
    ? []
    : [
        `${previewSweepPath} must sweep closed PRs' previews on a schedule: a pull_request close event never starts for a conflicted PR`,
      ];
}

export function validateNetlifyPrPreviewWorkflow(
  workflow: Record<string, unknown>,
  source: string,
): string[] {
  const issues: string[] = [];
  const triggers = asRecord(workflow.on);
  const jobs = asRecord(workflow.jobs);
  const issueComment = asRecord(triggers?.issue_comment);
  const issueCommentTypes = issueComment?.types;
  const pullRequestClosed = asRecord(triggers?.pull_request);
  const pullRequestClosedTypes = pullRequestClosed?.types;
  const authorize = asRecord(jobs?.authorize);
  const authorizeSteps =
    (authorize?.steps as Array<Record<string, unknown>> | undefined) ?? [];
  const commandScript = String(
    authorizeSteps.find((step) => step.name === "Parse the selected app")
      ?.run ?? "",
  );
  const authorizeScript = String(
    authorizeSteps
      .map((step) => asRecord(step.with))
      .find((withValues) =>
        String(withValues?.script ?? "").includes("github.rest.pulls.get"),
      )?.script ?? "",
  );
  const build = asRecord(jobs?.build);
  const buildWith = asRecord(build?.with);
  const buildPermissions = asRecord(build?.permissions);
  const revalidate = asRecord(jobs?.revalidate);
  const revalidatePermissions = asRecord(revalidate?.permissions);
  const revalidateSteps = Array.isArray(revalidate?.steps)
    ? revalidate.steps.map(asRecord)
    : [];
  const revalidateStep = revalidateSteps.find(
    (step) => step?.name === "Confirm the authorized PR head is still current",
  );
  const revalidateEnv = asRecord(revalidateStep?.env);
  const revalidateScript = String(asRecord(revalidateStep?.with)?.script ?? "");
  const deploy = asRecord(jobs?.deploy);
  const deployWith = asRecord(deploy?.with);
  const workflowConcurrency = asRecord(workflow.concurrency);
  const previewSiteConcurrency = previewEligibleSiteNames()
    .map(
      (site) =>
        `contains(fromJSON('${JSON.stringify([`/preview ${site}`, `/preview ${site}\n`, `/preview ${site}\r\n`])}'), github.event.comment.body) && 'authorized-${site}'`,
    )
    .join(" || ");
  const expectedPreviewConcurrencyExpression = `( github.event.comment.author_association == 'OWNER' || github.event.comment.author_association == 'MEMBER' ) && github.event.comment.user.type == 'User' && ( ${previewSiteConcurrency} || format('unrecognized-{0}', github.run_id) ) || format('ignored-{0}', github.run_id)`;
  const expectedPreviewConcurrencyGroup = `netlify-pr-preview-\${{ github.event.issue.number || github.event.pull_request.number || github.run_id }}-\${{ ${expectedPreviewConcurrencyExpression} }}`;
  const deployment = asRecord(jobs?.deployment);
  const deploymentPermissions = asRecord(deployment?.permissions);
  const deploymentSteps = Array.isArray(deployment?.steps)
    ? deployment.steps.map(asRecord)
    : [];
  const deploymentRecordStep = deploymentSteps.find(
    (step) => step?.name === "Create the PR preview deployment",
  );
  const deploymentRecordEnv = asRecord(deploymentRecordStep?.env);
  const deploymentScript = githubScript(deployment ?? {});
  const createDeploymentOptions = callOptions(
    deploymentScript,
    "createDeployment",
  );
  const createDeploymentStatusOptions = callOptions(
    deploymentScript,
    "createDeploymentStatus",
  );
  const createDeploymentIndex = deploymentScript.indexOf(
    "github.rest.repos.createDeployment({",
  );
  const firstEligibilityCheckIndex = deploymentScript.indexOf(
    "if (!(await isCurrentInternalPullRequest()))",
  );
  const secondEligibilityCheckIndex = deploymentScript.indexOf(
    "if (!(await isCurrentInternalPullRequest()))",
    firstEligibilityCheckIndex + 1,
  );
  const createSuccessStatusIndex = deploymentScript.indexOf(
    "github.rest.repos.createDeploymentStatus({",
  );
  const createInactiveStatusIndex =
    deploymentScript.indexOf("state: 'inactive'");

  if (
    asRecord(triggers?.workflow_dispatch) ||
    !issueComment ||
    !Array.isArray(issueCommentTypes) ||
    issueCommentTypes.length !== 1 ||
    issueCommentTypes[0] !== "created"
  ) {
    issues.push(
      `${pullRequestPath} must use a default-branch PR comment as its manual preview trigger`,
    );
  }
  if (
    triggers?.pull_request_target !== undefined ||
    !pullRequestClosed ||
    !Array.isArray(pullRequestClosedTypes) ||
    pullRequestClosedTypes.length !== 1 ||
    pullRequestClosedTypes[0] !== "closed" ||
    !Array.isArray(pullRequestClosed.branches) ||
    !pullRequestClosed.branches.includes("main")
  ) {
    issues.push(
      `${pullRequestPath} must disable automatic PR previews and retain only closed-PR cleanup`,
    );
  }
  if (
    String(workflowConcurrency?.group ?? "")
      .replace(/\s+/g, " ")
      .trim() !== expectedPreviewConcurrencyGroup ||
    workflowConcurrency?.["cancel-in-progress"] !== false
  ) {
    issues.push(
      `${pullRequestPath} must serialize authorized PR-and-site requests before revalidation and isolate ignored comments`,
    );
  }
  const authorizeIf = String(authorize?.if ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (
    !authorize ||
    authorize["runs-on"] !== "ubuntu-latest" ||
    !authorizeIf.includes("github.event_name == 'issue_comment'") ||
    !authorizeIf.includes("github.event.action == 'created'") ||
    !authorizeIf.includes("github.event.issue.pull_request") ||
    !authorizeIf.includes("github.event.comment.author_association") ||
    !authorizeIf.includes("github.event.comment.user.type == 'User'") ||
    !authorizeIf.includes(
      "startsWith(github.event.comment.body, '/preview ')",
    ) ||
    asRecord(authorize.outputs)?.requester_login !==
      "${{ steps.authorize.outputs.requester_login }}" ||
    asRecord(authorize.permissions)?.contents !== "read" ||
    asRecord(authorize.permissions)?.["pull-requests"] !== "read" ||
    Object.keys(asRecord(authorize.permissions) ?? {}).some(
      (permission) => !["contents", "pull-requests"].includes(permission),
    ) ||
    !source.includes("context.payload.comment.author_association") ||
    !source.includes("context.payload.comment.user?.type !== 'User'") ||
    !source.includes("pullRequest.author_association") ||
    !source.includes(
      "REQUESTER_LOGIN: ${{ needs.authorize.outputs.requester_login }}",
    ) ||
    !source.includes("['OWNER', 'MEMBER']") ||
    !source.includes("pullRequest.user?.type !== 'User'") ||
    !source.includes("pullRequest.state !== 'open'") ||
    !source.includes("pullRequest.base.ref !== 'main'") ||
    !source.includes(
      "pullRequest.head.repo?.full_name?.toLowerCase() !== fullName",
    ) ||
    !commandScript.includes("previewSiteFromCommand(event.comment.body)") ||
    !commandScript.includes("readFileSync(process.env.GITHUB_EVENT_PATH") ||
    !commandScript.includes("process.env.GITHUB_OUTPUT") ||
    !source.includes("github.event.issue.number") ||
    !source.includes("steps.command.outputs.site")
  ) {
    issues.push(
      `${pullRequestPath} must gate internal comments to one eligible site and an internal, open, same-repository PR targeting main`,
    );
  }
  if (
    !authorizeScript.includes("github.rest.pulls.get") ||
    !authorizeScript.includes("pullRequest.author_association") ||
    !authorizeScript.includes("['OWNER', 'MEMBER']") ||
    !authorizeScript.includes("pullRequest.user?.type !== 'User'") ||
    !authorizeScript.includes("pullRequest.state !== 'open'") ||
    !authorizeScript.includes("pullRequest.base.ref !== 'main'") ||
    !/!\['OWNER', 'MEMBER'\]\.includes\(pullRequest\.author_association\)\s*&&\s*pullRequest\.user\.login\?\.toLowerCase\(\)\s*!==\s*context\.payload\.comment\.user\.login\.toLowerCase\(\)/.test(
      authorizeScript,
    ) ||
    !authorizeScript.includes(
      "core.setOutput('requester_login', context.payload.comment.user.login)",
    ) ||
    !authorizeScript.includes(
      "pullRequest.head.repo?.full_name?.toLowerCase() !== fullName",
    ) ||
    !authorizeScript.includes(
      "core.setOutput('source_ref', pullRequest.head.sha)",
    ) ||
    !authorizeScript.includes(
      "core.setOutput('checkout_ref', pullRequest.base.sha)",
    )
  ) {
    issues.push(
      `${pullRequestPath} must resolve the PR and pin its head and base revisions before deployment`,
    );
  }
  if (build?.uses !== "./.github/workflows/deploy-netlify-prebuilt.yml") {
    issues.push(
      `${pullRequestPath} build job must call the reusable Netlify workflow`,
    );
  }
  if (deploy?.uses !== "./.github/workflows/deploy-netlify-prebuilt.yml") {
    issues.push(
      `${pullRequestPath} deploy job must call the reusable Netlify workflow`,
    );
  }
  if (buildWith?.target !== "preview" || buildWith?.deploy !== false) {
    issues.push(
      `${pullRequestPath} build job must build previews without deploying`,
    );
  }
  if (buildWith?.artifact_upload !== true || !buildWith?.artifact_name) {
    issues.push(
      `${pullRequestPath} build job must upload a named prebuilt artifact`,
    );
  }
  if (
    asRecord(build?.secrets) ||
    buildPermissions?.contents !== "read" ||
    Object.keys(buildPermissions ?? {}).some(
      (permission) => permission !== "contents",
    )
  ) {
    issues.push(
      `${pullRequestPath} PR build job must not receive deployment secrets`,
    );
  }
  if (
    !Array.isArray(build?.needs) ||
    !build.needs.includes("authorize") ||
    !String(build.if ?? "").includes("needs.authorize.result == 'success'") ||
    buildWith?.site !== "${{ needs.authorize.outputs.site }}" ||
    buildWith?.source_ref !== "${{ needs.authorize.outputs.source_ref }}"
  ) {
    issues.push(
      `${pullRequestPath} build job must depend on authorization and use its pinned PR source`,
    );
  }
  if (
    !revalidate ||
    revalidate["runs-on"] !== "ubuntu-latest" ||
    !Array.isArray(revalidate.needs) ||
    !revalidate.needs.includes("authorize") ||
    !revalidate.needs.includes("build") ||
    !String(revalidate.if ?? "").includes(
      "needs.authorize.result == 'success'",
    ) ||
    !String(revalidate.if ?? "").includes("needs.build.result == 'success'") ||
    revalidatePermissions?.["pull-requests"] !== "read" ||
    Object.keys(revalidatePermissions ?? {}).some(
      (permission) => permission !== "pull-requests",
    ) ||
    !revalidateStep ||
    revalidateEnv?.PULL_REQUEST_NUMBER !==
      "${{ needs.authorize.outputs.pull_request_number }}" ||
    revalidateEnv?.REQUESTER_LOGIN !==
      "${{ needs.authorize.outputs.requester_login }}" ||
    revalidateEnv?.SOURCE_REF !== "${{ needs.authorize.outputs.source_ref }}" ||
    !revalidateScript.includes("github.rest.pulls.get") ||
    !revalidateScript.includes("pullRequest.state !== 'open'") ||
    !revalidateScript.includes("pullRequest.base.ref !== 'main'") ||
    !/!\['OWNER', 'MEMBER'\]\.includes\(pullRequest\.author_association\)\s*&&\s*pullRequest\.user\.login\?\.toLowerCase\(\)\s*!==\s*process\.env\.REQUESTER_LOGIN\.toLowerCase\(\)/.test(
      revalidateScript,
    ) ||
    !revalidateScript.includes(
      "pullRequest.base.repo?.full_name?.toLowerCase() !== fullName",
    ) ||
    !revalidateScript.includes(
      "!['OWNER', 'MEMBER'].includes(pullRequest.author_association)",
    ) ||
    !revalidateScript.includes(
      "pullRequest.head.sha !== process.env.SOURCE_REF",
    ) ||
    !revalidateScript.includes(
      "pullRequest.head.repo?.full_name?.toLowerCase() !== fullName",
    ) ||
    !revalidateScript.includes("pullRequest.user?.type !== 'User'")
  ) {
    issues.push(
      `${pullRequestPath} must revalidate the pinned internal PR after build with only read permissions before deploy`,
    );
  }
  if (
    !deployment ||
    deployment["runs-on"] !== "ubuntu-latest" ||
    !Array.isArray(deployment.needs) ||
    !deployment.needs.includes("deploy") ||
    !deployment.needs.includes("authorize") ||
    deploymentPermissions?.actions !== "read" ||
    deploymentPermissions?.contents !== "read" ||
    deploymentPermissions?.deployments !== "write" ||
    Object.keys(deploymentPermissions ?? {}).some(
      (permission) =>
        !["actions", "contents", "deployments", "pull-requests"].includes(
          permission,
        ),
    ) ||
    deploymentPermissions?.["pull-requests"] !== "read" ||
    deploymentRecordEnv?.REQUESTER_LOGIN !==
      "${{ needs.authorize.outputs.requester_login }}" ||
    asRecord(jobs?.comment) ||
    !source.includes("actions/download-artifact@") ||
    !source.includes("actions/github-script@") ||
    !source.includes("listJobsForWorkflowRun") ||
    !source.includes("listWorkflowRunArtifacts") ||
    !source.includes("artifact-ids:") ||
    !source.includes("started_at") ||
    !source.includes("created_at") ||
    !source.includes("needs.deploy.result != 'cancelled'") ||
    !source.includes("continue-on-error: true") ||
    !source.includes("No successful deploy record") ||
    !createDeploymentOptions.includes("ref: process.env.SOURCE_REF") ||
    !createDeploymentOptions.includes("environment,") ||
    !createDeploymentOptions.includes("auto_merge: false") ||
    !createDeploymentOptions.includes("required_contexts: []") ||
    !createDeploymentOptions.includes("transient_environment: true") ||
    !createDeploymentStatusOptions.includes(
      "deployment_id: deployment.data.id",
    ) ||
    !createDeploymentStatusOptions.includes("state: 'success'") ||
    !createDeploymentStatusOptions.includes(
      "environment_url: record.deployUrl",
    ) ||
    !createDeploymentStatusOptions.includes("log_url:") ||
    !deploymentScript.includes("github.rest.pulls.get") ||
    !deploymentScript.includes("pullRequest.state === 'open'") ||
    !deploymentScript.includes("pullRequest.base.ref === 'main'") ||
    !/\['OWNER', 'MEMBER'\]\.includes\(pullRequest\.author_association\)\s*\|\|\s*pullRequest\.user\.login\?\.toLowerCase\(\)\s*===\s*process\.env\.REQUESTER_LOGIN\.toLowerCase\(\)/.test(
      deploymentScript,
    ) ||
    !deploymentScript.includes(
      "['OWNER', 'MEMBER'].includes(pullRequest.author_association)",
    ) ||
    !deploymentScript.includes(
      "pullRequest.head.sha === process.env.SOURCE_REF",
    ) ||
    firstEligibilityCheckIndex < 0 ||
    firstEligibilityCheckIndex >= createDeploymentIndex ||
    secondEligibilityCheckIndex <= createSuccessStatusIndex ||
    secondEligibilityCheckIndex < 0 ||
    createInactiveStatusIndex <= secondEligibilityCheckIndex ||
    !deploymentScript.includes(
      "const environment = `pr-${process.env.PULL_REQUEST_NUMBER}-${record.siteName}`",
    ) ||
    source.includes("issues: write") ||
    source.includes("pull-requests: write") ||
    source.includes("createComment") ||
    source.includes("updateComment")
  ) {
    issues.push(
      `${pullRequestPath} deployment job must own deployment permissions and publish the trusted deploy record`,
    );
  }
  if (deployWith?.target !== "preview") {
    issues.push(`${pullRequestPath} deploy job must pass target=preview`);
  }
  if (
    asRecord(deploy.permissions)?.contents !== "read" ||
    Object.keys(asRecord(deploy.permissions) ?? {}).some(
      (permission) => permission !== "contents",
    )
  ) {
    issues.push(
      `${pullRequestPath} deploy job must retain contents access only`,
    );
  }
  if (deployWith?.build_context !== "deploy-preview") {
    issues.push(
      `${pullRequestPath} deploy job must pass build_context=deploy-preview`,
    );
  }
  if (deployWith?.deploy !== true || deployWith?.deploy_mode !== "draft") {
    issues.push(
      `${pullRequestPath} deploy job must upload draft prebuilt artifacts`,
    );
  }
  if (deployWith?.artifact_download !== true || !deployWith?.artifact_name) {
    issues.push(
      `${pullRequestPath} deploy job must download the prebuilt artifact`,
    );
  }
  if (
    deployWith?.checkout_ref !== "${{ needs.authorize.outputs.checkout_ref }}"
  ) {
    issues.push(
      `${pullRequestPath} deploy job must use the trusted pull request base checkout`,
    );
  }
  if (
    !Array.isArray(deploy?.needs) ||
    !deploy.needs.includes("authorize") ||
    !deploy.needs.includes("build") ||
    !deploy.needs.includes("revalidate") ||
    !String(deploy.if ?? "").includes("needs.authorize.result == 'success'") ||
    !String(deploy.if ?? "").includes("needs.build.result == 'success'") ||
    !String(deploy.if ?? "").includes("needs.revalidate.result == 'success'") ||
    deployWith?.site !== "${{ needs.authorize.outputs.site }}" ||
    deployWith?.source_ref !== "${{ needs.authorize.outputs.source_ref }}" ||
    deployWith?.pull_request_number !==
      "${{ fromJSON(needs.authorize.outputs.pull_request_number) }}" ||
    deploy?.concurrency !== undefined
  ) {
    issues.push(
      `${pullRequestPath} deploy job must wait for authorization and the secret-free build`,
    );
  }
  if (
    !source.includes("pull_request_number") ||
    !source.includes("preview_alias")
  ) {
    issues.push(
      `${pullRequestPath} must pass a PR number and stable preview alias`,
    );
  }
  const cleanup = asRecord(jobs?.cleanup);
  const cleanupConcurrency = asRecord(cleanup?.concurrency);
  const cleanupMatrix = asRecord(asRecord(cleanup?.strategy)?.matrix);
  if (
    !cleanup ||
    cleanup["timeout-minutes"] !== 15 ||
    !String(cleanup.if ?? "").includes("github.event.action == 'closed'") ||
    !String(cleanup.if ?? "").includes(
      "github.event.pull_request.head.repo.full_name == github.repository",
    )
  ) {
    issues.push(`${pullRequestPath} must define closed-PR preview cleanup`);
  }
  if (
    !Array.isArray(cleanupMatrix?.site) ||
    JSON.stringify(cleanupMatrix.site) !==
      JSON.stringify(previewEligibleSiteNames()) ||
    cleanupConcurrency?.group !==
      "netlify-pr-preview-${{ github.event.pull_request.number }}-authorized-${{ matrix.site }}" ||
    cleanupConcurrency["cancel-in-progress"] !== true ||
    !source.includes('--site "$SITE_NAME"')
  ) {
    issues.push(
      `${pullRequestPath} cleanup must cancel each eligible PR-and-app deploy queue and target that app`,
    );
  }
  if (
    !source.includes("cleanup-netlify-pr-previews.ts") ||
    source.includes("listSiteDeploys")
  ) {
    issues.push(
      `${pullRequestPath} closed-PR cleanup must use the targeted cleanup script instead of scanning full Netlify deploy history`,
    );
  }
  issues.push(...validateCleanupPreflight(jobs));
  return issues;
}

export function validateGoogleCallbackVerificationWorkflow(
  workflow: string,
): string[] {
  const issues: string[] = [];
  const verifyStart = workflow.indexOf(
    "name: Verify Google OAuth redirect registration",
  );
  const rollbackStart = workflow.indexOf(
    "name: Roll back after Google callback verification failure",
    verifyStart,
  );
  const failStart = workflow.indexOf(
    "name: Fail after Google callback verification",
    rollbackStart,
  );
  const verify =
    verifyStart >= 0 && rollbackStart > verifyStart
      ? workflow.slice(verifyStart, rollbackStart)
      : "";
  const rollback =
    rollbackStart >= 0 && failStart > rollbackStart
      ? workflow.slice(rollbackStart, failStart)
      : "";

  if (!verify) {
    issues.push(
      `${reusablePath} must verify Google OAuth after publishing a deploy`,
    );
  } else {
    if (
      !verify.includes(
        "node --experimental-strip-types scripts/check-google-redirect-uris.ts",
      )
    ) {
      issues.push(
        `${reusablePath} Google OAuth verification must run the probe directly with the supported Node loader`,
      );
    }
    if (verify.includes("pnpm check:google-redirect-uris")) {
      issues.push(
        `${reusablePath} Google OAuth verification must not depend on a package-script indirection`,
      );
    }
    if (
      !rollback.includes("id: google_callback_rollback") ||
      !rollback.includes("restored_deploy_id") ||
      !rollback.includes("process.env.GITHUB_OUTPUT")
    ) {
      issues.push(
        `${reusablePath} Google OAuth rollback must expose its returned deploy id to failure cleanup`,
      );
    }
  }

  if (
    !rollback ||
    !rollback.includes("steps.google_redirect.outcome == 'failure'") ||
    !rollback.includes("steps.google_redirect.outputs.exit_code == '1'")
  ) {
    issues.push(
      `${reusablePath} must roll back only definitive Google OAuth mismatches (exit code 1); inconclusive checks must not roll back`,
    );
  }
  return issues;
}

export function validateNetlifyApiRateLimitHandling(
  workflow: string,
): string[] {
  const issues: string[] = [];
  if (!workflow.includes("scripts/netlify-api-request.ts")) {
    issues.push(
      `${reusablePath} Netlify API calls must use the bounded rate-limit helper`,
    );
  }
  if (workflow.includes("fetch(")) {
    issues.push(
      `${reusablePath} must not make raw Netlify fetch calls outside the rate-limit helper`,
    );
  }
  return issues;
}

try {
  for (const [path, source] of [
    [reusablePath, reusable],
    [productionPath, production],
    [betaPath, beta],
    [pullRequestPath, pullRequest],
    [docsProductionPath, docsProduction],
    [manageProductionPath, manageProduction],
    [promotePath, promote],
    [previewSweepPath, previewSweep],
  ] as const) {
    const document = asRecord(parse(source));
    if (!document) {
      throw new Error(`${path} must contain a YAML mapping at the root`);
    }
    parsedWorkflows.set(path, document);
  }
  for (const fileName of readdirSync(".github/workflows")) {
    if (!/\.ya?ml$/.test(fileName)) continue;
    const path = `.github/workflows/${fileName}`;
    if (parsedWorkflows.has(path)) continue;
    const source = readFileSync(path, "utf8");
    const document = asRecord(parse(source));
    if (!document) {
      throw new Error(`${path} must contain a YAML mapping at the root`);
    }
    const hasReusableCaller = Object.values(asRecord(document.jobs) ?? {}).some(
      (value) => asRecord(value)?.uses === `./${reusablePath}`,
    );
    if (!hasReusableCaller) continue;
    parsedWorkflows.set(path, document);
  }
  if (!reusable.includes("workflow_call:")) {
    issues.push(`${reusablePath} must remain a reusable workflow`);
  }
} catch (error) {
  issues.push(
    `Netlify prebuilt workflows must be valid YAML: ${String(error)}`,
  );
}

const reusableDocument = parsedWorkflows.get(reusablePath);
issues.push(...validateReusableWorkflowConcurrency(reusableDocument ?? {}));
issues.push(...validateReusableWorkflowPermissions(reusableDocument ?? {}));
issues.push(...validateReusablePreviewRecordPlacement(reusableDocument ?? {}));
for (const [path, workflow] of parsedWorkflows) {
  if (path === reusablePath) continue;
  issues.push(...validateReusableCallerPermissions(workflow, path));
}
issues.push(
  ...validateNetlifyPrPreviewWorkflow(
    parsedWorkflows.get(pullRequestPath) ?? {},
    pullRequest,
  ),
);
issues.push(
  ...validateNetlifyPrPreviewSweep(parsedWorkflows.get(previewSweepPath)),
);

if (
  asRecord(reusableDocument?.concurrency)?.["cancel-in-progress"] !== false ||
  asRecord(reusableDocument?.concurrency)?.queue !== "max"
) {
  issues.push(
    `${reusablePath} must keep accepted publishers alive and queue every site deployment`,
  );
}
const betaWorkflowConcurrency = asRecord(
  parsedWorkflows.get(betaPath)?.concurrency,
);
const betaWorkflowConcurrencyGroup = String(
  betaWorkflowConcurrency?.group ?? "",
);
const betaWorkflowDispatchInputs = asRecord(
  asRecord(asRecord(parsedWorkflows.get(betaPath)?.on)?.workflow_dispatch)
    ?.inputs,
);
if (
  !betaWorkflowConcurrencyGroup.includes(
    "github.event_name == 'workflow_dispatch'",
  ) ||
  !asRecord(betaWorkflowDispatchInputs?.handoff) ||
  !betaWorkflowConcurrencyGroup.includes("!inputs.handoff") ||
  !betaWorkflowConcurrencyGroup.includes(
    "format('deploy-agent-native-beta-manual-{0}', github.run_id)",
  ) ||
  !betaWorkflowConcurrencyGroup.includes(
    "'deploy-agent-native-beta-sites-prebuilt'",
  ) ||
  betaWorkflowConcurrency?.["cancel-in-progress"] !== false
) {
  issues.push(
    `${betaPath} must isolate manual validation and support production handoff requeues`,
  );
}
const reusableDeployJobConfig = asRecord(
  asRecord(reusableDocument?.jobs)?.deploy,
);
if (reusableDeployJobConfig?.["timeout-minutes"] !== 150) {
  issues.push(
    `${reusablePath} must reserve cleanup time after the Netlify publish wait`,
  );
}
const reusableConcurrencyGroup = String(
  asRecord(reusableDocument?.concurrency)?.group ?? "",
);
const normalizedReusableConcurrencyGroup = reusableConcurrencyGroup.replace(
  /\s+/g,
  " ",
);
if (
  !normalizedReusableConcurrencyGroup.includes(
    "inputs.target == 'beta' && (inputs.site == 'design' || inputs.site == 'slides') && 'agent-native-production-site-design-slides'",
  ) ||
  !normalizedReusableConcurrencyGroup.includes(
    "inputs.target == 'beta' && format(",
  ) ||
  !normalizedReusableConcurrencyGroup.includes(
    "inputs.target == 'beta' && (!inputs.deploy || inputs.deploy_mode != 'production') && format('netlify-prebuilt-beta-build-{0}-{1}', inputs.site, github.run_id)",
  ) ||
  !normalizedReusableConcurrencyGroup.includes(
    "'agent-native-production-site-{0}', inputs.site == 'chat' && 'starter' || inputs.site",
  ) ||
  !normalizedReusableConcurrencyGroup.includes(
    "inputs.target == 'production' && (inputs.site == 'design' || inputs.site == 'slides') && 'agent-native-production-site-design-slides'",
  ) ||
  !normalizedReusableConcurrencyGroup.includes(
    "inputs.target == 'production' && format('agent-native-production-site-{0}', inputs.site)",
  ) ||
  !normalizedReusableConcurrencyGroup.includes(
    "github.event_name == 'workflow_dispatch'",
  ) ||
  !normalizedReusableConcurrencyGroup.includes("!inputs.caller") ||
  !normalizedReusableConcurrencyGroup.includes(
    "format('netlify-prebuilt-beta-direct-{0}-{1}', inputs.site, github.run_id)",
  ) ||
  !normalizedReusableConcurrencyGroup.includes(
    "!inputs.deploy || inputs.deploy_mode != 'production'",
  )
) {
  issues.push(
    `${reusablePath} beta publishes must share the serialized per-site publisher queue`,
  );
}

const productionConcurrency = asRecord(
  parsedWorkflows.get(productionPath)?.concurrency,
);
if (
  typeof productionConcurrency?.group !== "string" ||
  !productionConcurrency.group.includes("agent-native-production-fleet") ||
  productionConcurrency["cancel-in-progress"] !== false ||
  productionConcurrency.queue !== "max"
) {
  issues.push(
    `${productionPath} must keep every fleet run in its dedicated production queue`,
  );
}
const docsProductionDocument = parsedWorkflows.get(docsProductionPath);
const docsProductionConcurrency = asRecord(docsProductionDocument?.concurrency);
if (
  docsProductionConcurrency?.group !== "agent-native-docs-production" ||
  docsProductionConcurrency["cancel-in-progress"] !== false ||
  docsProductionConcurrency.queue !== "max"
) {
  issues.push(
    `${docsProductionPath} must preserve every pending path-filtered production run in its queue`,
  );
}
const docsProductionJobs = asRecord(docsProductionDocument?.jobs);
for (const jobName of ["pause-netlify-builds", "restore-netlify-builds"]) {
  const concurrency = asRecord(
    asRecord(docsProductionJobs?.[jobName])?.concurrency,
  );
  if (
    concurrency?.group !== "agent-native-production-site-fw" ||
    concurrency?.["cancel-in-progress"] !== false ||
    concurrency?.queue !== "max"
  ) {
    issues.push(
      `${docsProductionPath} ${jobName} must preserve every publisher in the fw production site queue`,
    );
  }
}
const docsPauseJob = asRecord(docsProductionJobs?.["pause-netlify-builds"]);
const docsRestoreJob = asRecord(docsProductionJobs?.["restore-netlify-builds"]);
if (
  !asRecord(docsPauseJob?.outputs)?.cutover_acquired ||
  !asRecord(docsPauseJob?.outputs)?.was_stopped ||
  typeof docsRestoreJob?.if !== "string" ||
  !docsRestoreJob.if.includes("always()") ||
  !String(docsRestoreJob.needs).includes("pause-netlify-builds") ||
  !docsProduction.includes("stop_builds: false") ||
  !docsProduction.includes(
    "needs.pause-netlify-builds.outputs.cutover_acquired",
  )
) {
  issues.push(
    `${docsProductionPath} must restore the prior Git-connected build setting after every pause attempt`,
  );
}

const buildStepStart = reusable.indexOf(
  "name: Build with the Netlify project configuration",
);
const buildStepEnd = reusable.indexOf(
  "name: Verify deploy directories",
  buildStepStart,
);
const clipsBuild =
  buildStepStart >= 0 && buildStepEnd > buildStepStart
    ? reusable.slice(buildStepStart, buildStepEnd)
    : "";
const hasOfflineSecretFreePreviewBuild =
  clipsBuild.includes(
    'if [[ "$TARGET" == "preview" && "$DEPLOY" != "true" ]]; then',
  ) &&
  clipsBuild.includes(
    'netlify build --context "$BUILD_CONTEXT" --filter "$SOURCE_TEMPLATE" --offline',
  ) &&
  clipsBuild.includes("netlify api getEnvVars") &&
  clipsBuild.includes('\\"scope\\":\\"builds\\"') &&
  clipsBuild.includes("scripts/netlify-prebuilt-build.ts") &&
  clipsBuild.includes(
    "BUILD_BRANCH: ${{ inputs.target == 'beta' && inputs.build_context == 'branch-deploy' && 'main' || '' }}",
  ) &&
  clipsBuild.includes('build_options+=(--branch "$BUILD_BRANCH")');
if (!hasOfflineSecretFreePreviewBuild) {
  issues.push(
    `${reusablePath} must use Netlify offline mode for the secret-free PR build`,
  );
}
if (reusable.includes("--allow-missing-health")) {
  issues.push(
    `${reusablePath} must require strict database health for every PR preview`,
  );
}
const hasChatBuildOverride =
  clipsBuild.includes(
    'if [[ ( "$TARGET" == "beta" || "$TARGET" == "production" || "$TARGET" == "preview" ) && "$SOURCE_TEMPLATE" == "chat" ]];',
  ) &&
  chatNetlify.includes("agentNativePrebuiltBuild") &&
  chatNetlify.includes("agentNativePrebuiltDatabaseUrl") &&
  chatNetlify.includes("agentNativePrebuiltAuthSecret");
if (!hasChatBuildOverride) {
  issues.push(
    `${reusablePath} and ${chatNetlifyPath} must provide beta, production, and PR preview Chat build-only overrides for masked Netlify secrets`,
  );
}
const hasClipsAndPlanBuildOverride = clipsBuild.includes(
  '[[ "$SOURCE_TEMPLATE" == "clips" || "$SOURCE_TEMPLATE" == "plan" ]]',
);
const hasCrmBuildOverride = clipsBuild.includes(
  '[[ "$SOURCE_TEMPLATE" == "crm" ]]',
);
if (
  !hasClipsAndPlanBuildOverride ||
  !hasCrmBuildOverride ||
  !clipsBuild.includes("agentNativePrebuiltBuild=true") ||
  !clipsBuild.includes("agentNativePrebuiltDatabaseUrl=") ||
  !clipsBuild.includes("agentNativePrebuiltAuthSecret=") ||
  !clipsNetlify.includes("agentNativePrebuiltBuild") ||
  !clipsNetlify.includes("agentNativePrebuiltDatabaseUrl") ||
  !clipsNetlify.includes("agentNativePrebuiltAuthSecret") ||
  !/agentNativePrebuiltBuild:-\}.*!= \\"true\\".*migrate:production/.test(
    clipsNetlify,
  ) ||
  !crmNetlify.includes("agentNativePrebuiltBuild") ||
  !crmNetlify.includes("agentNativePrebuiltDatabaseUrl") ||
  !crmNetlify.includes("agentNativePrebuiltAuthSecret") ||
  !/agentNativePrebuiltBuild:-\}.*!= \\"true\\".*migrate:production/.test(
    crmNetlify,
  )
) {
  issues.push(
    `${reusablePath} must provide Clips, Plan, and CRM build-only env overrides without running production migrations`,
  );
}
const manageConcurrency = asRecord(
  parsedWorkflows.get(manageProductionPath)?.concurrency,
);
if (
  typeof manageConcurrency?.group !== "string" ||
  !manageConcurrency.group.includes("agent-native-production-manager")
) {
  issues.push(
    `${manageProductionPath} must use a manager-specific production queue`,
  );
}
const promoteConcurrency = asRecord(
  parsedWorkflows.get(promotePath)?.concurrency,
);
if (
  typeof promoteConcurrency?.group !== "string" ||
  !promoteConcurrency.group.includes("agent-native-production-promote")
) {
  issues.push(`${promotePath} must use a promotion-specific production queue`);
}
issues.push(
  ...validateProductionSiteConcurrency({
    production: parsedWorkflows.get(productionPath) ?? {},
    manage: parsedWorkflows.get(manageProductionPath) ?? {},
    promote: parsedWorkflows.get(promotePath) ?? {},
  }),
);

const reusableOn = asRecord(reusableDocument?.on);
const workflowCall = asRecord(reusableOn?.workflow_call);
const workflowCallInputs = asRecord(workflowCall?.inputs);
for (const input of [
  "target",
  "site",
  "build_context",
  "deploy",
  "deploy_mode",
  "smoke",
  "caller",
  "migration_only",
  "skip_build_migrations",
]) {
  if (!asRecord(workflowCallInputs?.[input])) {
    issues.push(`${reusablePath} workflow_call must define the ${input} input`);
  }
}

const reusableDeployJob = asRecord(asRecord(reusableDocument?.jobs)?.deploy);
const reusableSteps = Array.isArray(reusableDeployJob?.steps)
  ? reusableDeployJob.steps.map(asRecord)
  : [];
const parsedStepIndex = (name: string) =>
  reusableSteps.findIndex((step) => step?.name === name);
const parsedClientPairingIndex = parsedStepIndex(
  "Verify paired client and publish artifacts",
);
const parsedTrustedPreviewBuildIndex = parsedStepIndex(
  "Build trusted preview Functions for the PR artifact",
);
const parsedTrustedPreviewManifestIndex = parsedStepIndex(
  "Verify trusted preview server manifest",
);
const parsedPreviewSmokeIndex = parsedStepIndex(
  "Smoke-test the uploaded PR preview",
);
const parsedPauseIndex = parsedStepIndex(
  "Pause automatic Netlify builds for production cutover",
);
const parsedNetlifyMigrationIndex = parsedStepIndex(
  "Run the release migration from the Netlify environment",
);
const parsedClipsMigrationIndex = parsedStepIndex(
  "Run Clips release migrations",
);
const parsedCrmMigrationIndex = parsedStepIndex("Run CRM release migrations");
const parsedMailMigrationIndex = parsedStepIndex("Run Mail release migrations");
const parsedChatMigrationIndex = parsedStepIndex("Run Chat release migrations");
const parsedUnlockIndex = parsedStepIndex(
  "Unlock the published production deploy",
);
const parsedUploadIndex = parsedStepIndex("Upload the prebuilt deploy");
const parsedBetaPreMigrationFreshnessIndex = parsedStepIndex(
  "Verify beta source is current before beta migration",
);
const parsedBetaFreshnessIndex = parsedStepIndex(
  "Verify beta source is current immediately before upload",
);
const parsedPublishWaitIndex = parsedStepIndex(
  "Wait for the Netlify deploy to publish",
);
const parsedPurgeIndex = parsedStepIndex("Purge the published Netlify cache");
const parsedCacheVerificationIndex = parsedStepIndex(
  "Verify the deployed site still caches a miss",
);
const parsedLockIndex = parsedStepIndex("Lock the published production deploy");
const parsedResumeIndex = parsedStepIndex(
  "Resume automatic Netlify builds after production cutover",
);
const parsedCleanupIndex = parsedStepIndex(
  "Restore the production deploy lock after a failed cutover",
);
const parsedClientPairingStep = reusableSteps[parsedClientPairingIndex];
const parsedPreviewSmokeStep = reusableSteps[parsedPreviewSmokeIndex];
if (
  parsedClientPairingIndex < 0 ||
  parsedTrustedPreviewBuildIndex < 0 ||
  parsedClientPairingIndex >= parsedTrustedPreviewBuildIndex ||
  !reusable.includes("client_directory") ||
  !reusable.includes("AGENT_NATIVE_PREBUILT_CLIENT_DIR") ||
  !reusable.includes("verify-netlify-prebuilt-client.ts") ||
  !reusable.includes("artifact_root/client") ||
  !String(parsedClientPairingStep?.run ?? "").includes(
    '--client "$client_directory"',
  )
) {
  issues.push(
    `${reusablePath} must pair the PR client artifact with publish output before the trusted Functions build`,
  );
}
const parsedTrustedPreviewManifestStep =
  reusableSteps[parsedTrustedPreviewManifestIndex];
const trustedPreviewManifestRun = String(
  parsedTrustedPreviewManifestStep?.run ?? "",
);
const trustedPreviewManifestIf = String(
  parsedTrustedPreviewManifestStep?.if ?? "",
);
if (
  parsedTrustedPreviewManifestIndex < 0 ||
  parsedTrustedPreviewManifestIndex <= parsedTrustedPreviewBuildIndex ||
  parsedTrustedPreviewManifestIndex >= parsedUploadIndex ||
  !trustedPreviewManifestIf.includes("inputs.target == 'preview'") ||
  !trustedPreviewManifestIf.includes("inputs.deploy") ||
  !trustedPreviewManifestIf.includes("inputs.artifact_download") ||
  !trustedPreviewManifestIf.includes(
    "steps.target.outputs.source_template == 'dispatch'",
  ) ||
  !trustedPreviewManifestRun.includes('"$FUNCTIONS_DIRECTORY"') ||
  !trustedPreviewManifestRun.includes('"$PUBLISH_DIRECTORY"') ||
  !trustedPreviewManifestRun.includes('"$client_directory"') ||
  !trustedPreviewManifestRun.includes('--server "$FUNCTIONS_DIRECTORY"')
) {
  issues.push(
    `${reusablePath} must verify the trusted server manifest against the uploaded preview publish tree before upload`,
  );
}
const previewSmokeRun = String(parsedPreviewSmokeStep?.run ?? "");
const previewSmokeNodeHeredocs = [
  ...previewSmokeRun.matchAll(
    /node(?: --experimental-strip-types)? <<'NODE'\n([\s\S]*?)\n\s*NODE/g,
  ),
].map((match) => match[1]);
if (
  parsedPreviewSmokeIndex < 0 ||
  !previewSmokeRun.includes("immutable_url") ||
  !previewSmokeRun.includes("preview alias") ||
  !previewSmokeRun.includes("resolveNetlifyImmutableDeployUrl") ||
  !previewSmokeRun.includes("deploy?.id") ||
  !previewSmokeRun.includes("NETLIFY_SITE_ID") ||
  !previewSmokeRun.includes("PREVIEW_ALIAS") ||
  !previewSmokeRun.includes("resolveNetlifyPreviewAliasUrl") ||
  !previewSmokeRun.includes('if [[ "$alias_url" == "$immutable_url" ]]') ||
  previewSmokeNodeHeredocs.some((body) => /\bimmutable_url\b/.test(body)) ||
  !previewSmokeRun.includes("aliasUrl === process.env.IMMUTABLE_URL")
) {
  issues.push(
    `${reusablePath} PR preview smoke must probe both the immutable deploy URL and the mutable alias`,
  );
}
issues.push(...validateGoogleCallbackVerificationWorkflow(reusable));
issues.push(...validateNetlifyApiRateLimitHandling(reusable));
const parsedClipsMigrationIf = reusableSteps[parsedClipsMigrationIndex]?.if;
if (
  parsedClipsMigrationIndex < 0 ||
  typeof parsedClipsMigrationIf !== "string" ||
  !parsedClipsMigrationIf.includes("inputs.target == 'production'") ||
  !parsedClipsMigrationIf.includes("inputs.deploy") ||
  !parsedClipsMigrationIf.includes("inputs.deploy_mode == 'production'") ||
  !parsedClipsMigrationIf.includes("source_template == 'clips'") ||
  !reusable.includes("CLIPS_DATABASE_URL")
) {
  issues.push(
    `${reusablePath} must run Clips release migrations against CLIPS_DATABASE_URL before a production prebuilt deploy`,
  );
}
if (
  parsedCrmMigrationIndex < 0 ||
  parsedCrmMigrationIndex <= parsedPauseIndex ||
  parsedCrmMigrationIndex >= parsedUnlockIndex
) {
  issues.push(
    `${reusablePath} must pause automatic Netlify builds before running CRM release migrations`,
  );
}
const mailMigrationStep = reusableSteps[parsedMailMigrationIndex];
const mailMigrationIf = String(mailMigrationStep?.if ?? "");
const mailMigrationRun = String(mailMigrationStep?.run ?? "");
const netlifyMigrationIf = String(
  reusableSteps[parsedNetlifyMigrationIndex]?.if ?? "",
);
const buildWithNetlifyIndex = parsedStepIndex(
  "Build with the Netlify project configuration",
);
const buildWithNetlifyEnv = asRecord(reusableSteps[buildWithNetlifyIndex]?.env);
if (
  parsedMailMigrationIndex < 0 ||
  parsedMailMigrationIndex <= parsedPauseIndex ||
  parsedMailMigrationIndex >= parsedUnlockIndex ||
  !mailMigrationIf.includes("inputs.target == 'production'") ||
  !mailMigrationIf.includes("inputs.migration_only") ||
  !mailMigrationIf.includes("inputs.deploy_mode == 'production'") ||
  !mailMigrationIf.includes("source_template == 'mail'") ||
  !netlifyMigrationIf.includes("inputs.migration_only") ||
  !netlifyMigrationIf.includes("source_template == 'mail'") ||
  !mailMigrationRun.includes("netlify api getSiteDatabase") ||
  !mailMigrationRun.includes("netlify api getEnvVars") ||
  !mailMigrationRun.includes("netlifydb_owner") ||
  !mailMigrationRun.includes("pnpm --filter mail migrate:production") ||
  !String(buildWithNetlifyEnv?.SKIP_BUILD_MIGRATIONS ?? "").includes(
    "steps.target.outputs.source_template == 'mail'",
  )
) {
  issues.push(
    `${reusablePath} must skip Mail build-time migrations and run production Mail migrations with Netlify's writable owner connection before unlocking the deploy`,
  );
}
const chatMigrationStep = reusableSteps[parsedChatMigrationIndex];
const chatMigrationIf = String(chatMigrationStep?.if ?? "");
const chatMigrationRun = String(chatMigrationStep?.run ?? "");
if (
  parsedChatMigrationIndex < 0 ||
  parsedChatMigrationIndex <= parsedPauseIndex ||
  parsedChatMigrationIndex >= parsedUnlockIndex ||
  !chatMigrationIf.includes("inputs.target == 'production'") ||
  !chatMigrationIf.includes("inputs.deploy") ||
  !chatMigrationIf.includes("inputs.deploy_mode == 'production'") ||
  !chatMigrationIf.includes("source_template == 'chat'") ||
  !chatMigrationRun.includes("netlify api getSiteDatabase") ||
  !chatMigrationRun.includes("netlify api getEnvVars") ||
  !chatMigrationRun.includes("netlifydb_owner") ||
  !chatMigrationRun.includes("pnpm --filter chat migrate:production")
) {
  issues.push(
    `${reusablePath} must run Chat framework release migrations against its Netlify site database before unlocking a production deploy`,
  );
}
if (
  parsedPauseIndex < 0 ||
  parsedUnlockIndex < 0 ||
  parsedUploadIndex < 0 ||
  parsedPublishWaitIndex < 0 ||
  parsedPurgeIndex < 0 ||
  parsedLockIndex < 0 ||
  parsedResumeIndex < 0 ||
  parsedCleanupIndex < 0
) {
  issues.push(
    `${reusablePath} must define pause, unlock, upload, publish-wait, lock, resume, and failure-cleanup steps in parsed YAML`,
  );
} else if (
  parsedPauseIndex >= parsedUnlockIndex ||
  parsedUnlockIndex >= parsedUploadIndex ||
  parsedUploadIndex >= parsedPublishWaitIndex ||
  parsedPublishWaitIndex >= parsedPurgeIndex ||
  parsedPurgeIndex >= parsedLockIndex ||
  parsedLockIndex >= parsedCleanupIndex ||
  parsedCleanupIndex >= parsedResumeIndex
) {
  issues.push(
    `${reusablePath} parsed YAML steps must order unlock before upload before publish-wait before purge before lock before failure-cleanup before resume`,
  );
}
const parsedUnlockIf = reusableSteps[parsedUnlockIndex]?.if;
if (
  typeof parsedUnlockIf !== "string" ||
  !parsedUnlockIf.includes("inputs.target == 'production'") ||
  !parsedUnlockIf.includes("inputs.target == 'beta'") ||
  !parsedUnlockIf.includes("inputs.deploy") ||
  !parsedUnlockIf.includes("inputs.deploy_mode == 'production'")
) {
  issues.push(
    `${reusablePath} must unlock prior production-context deploys before beta or production uploads`,
  );
}
const parsedResumeIf = reusableSteps[parsedResumeIndex]?.if;
if (
  typeof parsedResumeIf !== "string" ||
  !parsedResumeIf.includes("inputs.target == 'production'") ||
  !parsedResumeIf.includes("inputs.deploy") ||
  !parsedResumeIf.includes("inputs.deploy_mode == 'production'") ||
  !parsedResumeIf.includes("always()")
) {
  issues.push(
    `${reusablePath} must always attempt automatic-build restoration after a production cutover`,
  );
}
issues.push(
  ...validatePublishedCachePurgeCondition(reusableSteps[parsedPurgeIndex]?.if),
);

const uploadStart = reusable.indexOf("name: Upload the prebuilt deploy");
const uploadEnd = reusable.indexOf(
  "name: Wait for the Netlify deploy to publish",
  uploadStart,
);
const purgeStart = reusable.indexOf("name: Purge the published Netlify cache");
const purgeEnd = reusable.indexOf(
  "name: Lock the published production deploy",
  purgeStart,
);
const unlockStart = reusable.indexOf(
  "name: Unlock the published production deploy",
);
if (unlockStart < 0 || (uploadStart >= 0 && unlockStart >= uploadStart)) {
  issues.push(
    `${reusablePath} must unlock the published deploy before a production upload`,
  );
} else {
  const unlock = reusable.slice(unlockStart, uploadStart);
  if (
    !unlock.includes("/unlock") ||
    !unlock.includes("locked !== false") ||
    !unlock.includes("/deploys?per_page=100&production=true&state=") ||
    !unlock.includes("nextPageUrl") ||
    !unlock.includes("ACTIVE_PRODUCTION_DEPLOY_STATES") ||
    !unlock.includes('"pending"') ||
    !unlock.includes('"uploaded"') ||
    !unlock.includes('"prepared"') ||
    !unlock.includes('"processed"') ||
    !unlock.includes('"pending_review"') ||
    !unlock.includes('"accepted"') ||
    !unlock.includes('"retrying"') ||
    !unlock.includes("encodeURIComponent(state)") ||
    !unlock.includes("production=true") ||
    !unlock.includes("Promise.all(states.map") ||
    !unlock.includes(
      '["error", "canceled", "rejected"].includes(candidate.state)',
    ) ||
    !unlock.includes("const preexistingDeployIds = new Set") ||
    !unlock.includes("preexistingDeployIds.has(candidate.id)") ||
    !unlock.includes('candidate.state !== "ready"') ||
    (
      unlock.match(/drainPendingDeploys\(deployId, preexistingDeployIds\)/g) ??
      []
    ).length < 2 ||
    !unlock.includes("candidate.published_at") ||
    !unlock.includes("Netlify pre-existing production ready deploy lookup") ||
    !unlock.includes('["ready"]') ||
    !unlock.includes("finalBeforeUnlock") ||
    !unlock.includes('TARGET === "beta"') ||
    !unlock.includes("published_deploy_source_ref") ||
    (
      unlock.match(
        /pendingProductionDeploys\([\s\S]*?publishedId,\s*preexistingDeployIds/g,
      ) ?? []
    ).length < 2
  ) {
    issues.push(
      `${reusablePath} production unlock must ignore pre-existing ready deploys and block ready deploys created during this run`,
    );
  }
  const baselineIndex = unlock.indexOf("const preexistingDeployIds = new Set");
  const siteLookupIndex = unlock.indexOf("const site = await readJson(");
  if (
    baselineIndex < 0 ||
    siteLookupIndex < 0 ||
    baselineIndex > siteLookupIndex
  ) {
    issues.push(
      `${reusablePath} must capture the ready production baseline before reading site/deploy state`,
    );
  }
}
if (purgeStart < 0 || purgeEnd <= purgeStart) {
  issues.push(
    `${reusablePath} must purge the published cache before locking the published deploy`,
  );
} else {
  const purge = reusable.slice(purgeStart, purgeEnd);
  if (
    !purge.includes('const api = "https://api.netlify.com/api/v1"') ||
    !purge.includes("requestNetlifyApi(`${api}/purge`") ||
    !purge.includes('method: "POST"') ||
    !purge.includes(
      "JSON.stringify({ site_id: process.env.NETLIFY_SITE_ID })",
    ) ||
    !purge.includes("response.ok")
  ) {
    issues.push(
      `${reusablePath} published cache purge must POST the site_id to Netlify and fail on a non-success response`,
    );
  }
}
const lockStart = reusable.indexOf(
  "name: Lock the published production deploy",
);
const pauseStart = reusable.indexOf(
  "name: Pause automatic Netlify builds for production cutover",
);
const cleanupStart = reusable.indexOf(
  "name: Restore the production deploy lock after a failed cutover",
);
const resumeStart = reusable.indexOf(
  "name: Resume automatic Netlify builds after production cutover",
);
const cleanupWindow = reusable.slice(cleanupStart, resumeStart);
if (
  pauseStart < 0 ||
  lockStart < 0 ||
  cleanupStart < 0 ||
  pauseStart >= unlockStart ||
  lockStart >= cleanupStart ||
  !reusable.slice(lockStart, cleanupStart).includes("/lock") ||
  !reusable.slice(lockStart, cleanupStart).includes("published_deploy") ||
  !reusable.slice(cleanupStart).includes("failure()") ||
  !reusable.slice(cleanupStart).includes("cutoverPublishedDeployId") ||
  !reusable.slice(cleanupStart).includes("cutoverNewDeployId") ||
  !reusable.slice(cleanupStart).includes("cutoverWasLocked") ||
  !cleanupWindow.includes("id: failure_cleanup") ||
  !cleanupWindow.includes("cutoverGoogleRollbackDeployId") ||
  !cleanupWindow.includes("callbackRestoredDeployId") ||
  !cleanupWindow.includes("currentDeployId !== callbackRestoredDeployId") ||
  !reusable
    .slice(cleanupStart)
    .includes('const action = expectedLocked ? "lock" : "unlock"') ||
  !cleanupWindow.includes(
    "/sites/${process.env.NETLIFY_SITE_ID}/deploys/${originalDeployId}/restore",
  ) ||
  !cleanupWindow.includes("restoredDeployId = restored?.id") ||
  !cleanupWindow.includes("waitForPublished(restoredDeployId)") ||
  !/restoreLockState\(\s*restoredDeployId,/.test(cleanupWindow) ||
  cleanupWindow.includes("waitForPublished(originalDeployId)") ||
  !cleanupWindow.includes("let rollbackError") ||
  !cleanupWindow.includes("let failedDeployLockError") ||
  !cleanupWindow.includes("rollbackError = error") ||
  !cleanupWindow.includes("failedDeployLockError = error") ||
  !cleanupWindow.includes("throw new AggregateError") ||
  !cleanupWindow.includes("rollbackError && failedDeployLockError") ||
  !/restoreLockState\(\s*newDeployId,\s*"true"/.test(cleanupWindow) ||
  !cleanupWindow.includes("currentDeployId === newDeployId") ||
  !cleanupWindow.includes("newDeployId !== originalDeployId") ||
  !cleanupWindow.includes("fallbackErrors") ||
  !cleanupWindow.includes("Failed production deploy") ||
  !cleanupWindow.includes("quarantined failed deploy") ||
  !cleanupWindow.includes("Restored previous production deploy") ||
  !cleanupWindow.includes("Preserved Google callback rollback deploy")
) {
  issues.push(
    `${reusablePath} must pause automatic builds before cutover, restore the prior deploy, lock the failed deploy, and fail-safe the production lock after cutover errors`,
  );
}
const pause = reusable.slice(pauseStart, unlockStart);
const cutoverAcquiredIndex = pause.indexOf("cutover_acquired=true");
const pauseVerificationIndex = pause.indexOf("await waitForBuildSetting");
if (
  !pause.includes("stop_builds") ||
  !pause.includes('method: "PATCH"') ||
  !pause.includes("was_stopped") ||
  cutoverAcquiredIndex < 0 ||
  pauseVerificationIndex <= cutoverAcquiredIndex
) {
  issues.push(
    `${reusablePath} production cutovers must record acquisition before fallible pause verification and preserve the prior stop_builds setting`,
  );
}
const cleanup = cleanupWindow;
if (!cleanup.includes("cutoverWasPaused") || cleanup.includes("stop_builds")) {
  issues.push(
    `${reusablePath} production cleanup must restore the prior automatic-build setting`,
  );
}
if (!cleanup.includes("!process.env.cutoverPublishedDeployId")) {
  issues.push(
    `${reusablePath} production cleanup must leave lock state unchanged without a recorded unlock state`,
  );
}
const resumeWindow = reusable.slice(resumeStart);
const noCutoverStateCheck = 'process.env.cutoverWasPaused !== "true"';
if (
  resumeStart < 0 ||
  cleanupStart >= resumeStart ||
  !resumeWindow.includes(noCutoverStateCheck) ||
  !resumeWindow.includes("steps.failure_cleanup.outcome == 'success'") ||
  !resumeWindow.includes("steps.failure_cleanup.outcome == 'skipped'") ||
  resumeWindow.includes("steps.failure_cleanup.outcome != 'failure'")
) {
  issues.push(
    `${reusablePath} production resume must leave automatic builds unchanged when pause state was not acquired`,
  );
}
if (
  !cleanup.includes(noCutoverStateCheck) ||
  !cleanup.includes("!process.env.cutoverPublishedDeployId")
) {
  issues.push(
    `${reusablePath} production cleanup must leave lock state unchanged without a recorded unlock state`,
  );
}
if (uploadStart < 0 || uploadEnd <= uploadStart) {
  issues.push(
    `${reusablePath} must retain an ordered prebuilt upload step and publish-wait step`,
  );
} else {
  const upload = reusable.slice(uploadStart, uploadEnd);
  if (
    !/\bnetlify\s+deploy\b/.test(upload) ||
    !/(^|\s)--no-build(?:\s|$)/m.test(upload)
  ) {
    issues.push(
      `${reusablePath} upload step must invoke netlify deploy with --no-build`,
    );
  }
  if (/--context(?:\s|=|\)|$)/m.test(upload)) {
    issues.push(
      "prebuilt uploads must not pass --context with --no-build; the Netlify CLI rejects that combination",
    );
  }
}

for (const [path, target, buildContext] of [
  [productionPath, "production", "production"],
  [betaPath, "beta", "branch-deploy"],
] as const) {
  const document = parsedWorkflows.get(path);
  const deployJob = asRecord(asRecord(document?.jobs)?.deploy);
  const deployWith = asRecord(deployJob?.with);
  if (deployJob?.uses !== "./.github/workflows/deploy-netlify-prebuilt.yml") {
    issues.push(`${path} deploy job must call the reusable Netlify workflow`);
  }
  if (deployWith?.target !== target) {
    issues.push(`${path} deploy job must pass target=${target}`);
  }
  if (deployWith?.build_context !== buildContext) {
    issues.push(`${path} deploy job must pass build_context=${buildContext}`);
  }
  const expectedCaller =
    path === betaPath
      ? "${{ github.event_name == 'workflow_dispatch' && inputs.handoff && 'automatic' || github.event_name == 'workflow_dispatch' && 'manual' || 'automatic' }}"
      : "fleet";
  if (deployWith?.caller !== expectedCaller) {
    issues.push(
      `${path} deploy job must explicitly select the reusable workflow child queue`,
    );
  }
  if (
    path === betaPath &&
    asRecord(deployJob?.strategy)?.["max-parallel"] !== 8
  ) {
    issues.push(`${path} must allow beta artifact builds to run concurrently`);
  }
  if (
    path === betaPath &&
    (deployWith?.artifact_download !== true ||
      typeof deployWith?.artifact_name !== "string" ||
      !String(deployWith.artifact_name).includes("github.run_id"))
  ) {
    issues.push(
      `${path} publish job must deploy the per-run prebuilt artifact`,
    );
  }
}

const betaResolveSourceJob = asRecord(
  asRecord(parsedWorkflows.get(betaPath)?.jobs)?.["resolve-source"],
);
const betaResolveSourceStep = (
  (betaResolveSourceJob?.steps as Array<Record<string, unknown>> | undefined) ??
  []
).find((step) => step.id === "source");
const betaResolveSourceScript = String(
  asRecord(betaResolveSourceStep?.with)?.script ?? "",
);
const betaDeployJob = asRecord(
  asRecord(parsedWorkflows.get(betaPath)?.jobs)?.deploy,
);
const betaBuildJob = asRecord(
  asRecord(parsedWorkflows.get(betaPath)?.jobs)?.build,
);
const betaBuildWith = asRecord(betaBuildJob?.with);
const betaBuildNeeds = Array.isArray(betaBuildJob?.needs)
  ? betaBuildJob.needs
  : [];
const betaDeployNeeds = Array.isArray(betaDeployJob?.needs)
  ? betaDeployJob.needs
  : [];
const betaMigrationStep = reusableSteps.find(
  (step) =>
    step?.name === "Run the beta release migration against the site database",
);
const betaMigrationIndex = reusableSteps.indexOf(betaMigrationStep ?? null);
const betaSmokeStep = reusableSteps.find(
  (step) => step?.name === "Smoke-test the uploaded deploy",
);
const betaSmokeRollbackStep = reusableSteps.find(
  (step) =>
    step?.name === "Roll back beta deploy after smoke verification failure",
);
const betaFailureCleanupStep = reusableSteps.find(
  (step) => step?.name === "Pin the beta site after a failed cutover",
);
const betaSmokeIndex = reusableSteps.indexOf(betaSmokeStep ?? null);
const betaSmokeRollbackIndex = reusableSteps.indexOf(
  betaSmokeRollbackStep ?? null,
);
const betaFailureCleanupIndex = reusableSteps.indexOf(
  betaFailureCleanupStep ?? null,
);
const buildIndex = parsedStepIndex(
  "Build with the Netlify project configuration",
);
const productionDiscoverJob = asRecord(
  asRecord(parsedWorkflows.get(productionPath)?.jobs)?.["discover-sites"],
);
const productionDiscoverOutputs = asRecord(productionDiscoverJob?.outputs);
const productionJobs = asRecord(parsedWorkflows.get(productionPath)?.jobs);
if (
  asRecord(parsedWorkflows.get(betaPath)?.permissions)?.contents !== "read" ||
  betaBuildJob?.uses !== `./${reusablePath}` ||
  betaBuildWith?.target !== "beta" ||
  betaBuildWith?.deploy !== false ||
  betaBuildWith?.deploy_mode !== "draft" ||
  betaBuildWith?.artifact_upload !== true ||
  typeof betaBuildWith?.artifact_name !== "string" ||
  !String(betaBuildWith.artifact_name).includes("github.run_id") ||
  asRecord(betaBuildJob?.strategy)?.["max-parallel"] !== 8 ||
  !betaBuildNeeds.includes("resolve-source") ||
  !betaBuildNeeds.includes("discover-sites") ||
  !betaDeployNeeds.includes("resolve-source") ||
  !betaDeployNeeds.includes("discover-sites") ||
  !betaDeployNeeds.includes("build") ||
  betaDeployNeeds.includes("schema-gate") ||
  asRecord(parsedWorkflows.get(betaPath)?.jobs)?.["schema-gate"] ||
  beta.includes("migrated_source_sha") ||
  beta.includes("agent-native-beta-pending") ||
  beta.includes("agent-native-beta-migrated")
) {
  issues.push(
    `${betaPath} must publish through the reusable migration-aware lane with read-only contents access`,
  );
}

const betaMigrationIf = String(betaMigrationStep?.if ?? "");
const betaMigrationEnv = asRecord(betaMigrationStep?.env);
const betaMigrationRun = String(betaMigrationStep?.run ?? "");
if (
  betaMigrationIndex < 0 ||
  buildIndex < 0 ||
  parsedUploadIndex < 0 ||
  parsedBetaPreMigrationFreshnessIndex < 0 ||
  parsedBetaFreshnessIndex < 0 ||
  parsedBetaPreMigrationFreshnessIndex >= betaMigrationIndex ||
  betaMigrationIndex >= parsedBetaFreshnessIndex ||
  parsedBetaFreshnessIndex >= parsedUploadIndex ||
  betaMigrationIndex <= buildIndex ||
  betaMigrationIndex >= parsedUploadIndex ||
  !betaMigrationIf.includes("inputs.target == 'beta'") ||
  !betaMigrationIf.includes("inputs.deploy") ||
  !betaMigrationIf.includes("inputs.deploy_mode == 'production'") ||
  !betaMigrationIf.includes(
    "steps.beta_pre_migration_freshness.outputs.current == 'true'",
  ) ||
  betaMigrationEnv?.BUILD_CONTEXT !== "production" ||
  betaMigrationEnv?.NETLIFY_MIGRATION_SITE_ID !==
    "${{ steps.target.outputs.site_id }}" ||
  betaMigrationEnv?.BETA_DATABASE_URL_SECRET !==
    "${{ secrets[format('BETA_DATABASE_URL_{0}', steps.target.outputs.source_template)] }}" ||
  !betaMigrationRun.includes("BETA_DATABASE_URL_SECRET:?") ||
  betaMigrationRun.includes("NETLIFY_PREVIEW_DATABASE_URL") ||
  !betaMigrationRun.includes("BETA_DATABASE_URL_SECRET") ||
  betaMigrationRun.includes("relying on the strict") ||
  !betaMigrationRun.includes("CONTEXT=production") ||
  !betaMigrationRun.includes("pnpm --filter") ||
  !betaMigrationRun.includes("migrate:production") ||
  !betaMigrationRun.includes("No beta PostgreSQL migration URL")
) {
  issues.push(
    `${reusablePath} must require each beta site's dedicated database mirror after artifact validation and before publishing it`,
  );
}

const betaSmokeRollbackIf = String(betaSmokeRollbackStep?.if ?? "");
const betaSmokeRollbackRun = String(betaSmokeRollbackStep?.run ?? "");
if (
  betaSmokeIndex < 0 ||
  betaSmokeRollbackIndex <= betaSmokeIndex ||
  betaSmokeStep?.id !== "beta_smoke" ||
  betaSmokeRollbackStep?.id !== "beta_smoke_rollback" ||
  !betaSmokeRollbackIf.includes("always()") ||
  !betaSmokeRollbackIf.includes("steps.beta_smoke.outcome == 'failure'") ||
  !betaSmokeRollbackIf.includes(
    "steps.previous.outputs.published_deploy_id != ''",
  ) ||
  !betaSmokeRollbackRun.includes("PREVIOUS_DEPLOY_ID") ||
  !betaSmokeRollbackRun.includes("const beforeRestore =") ||
  !betaSmokeRollbackRun.includes("Netlify beta smoke rollback precondition") ||
  !betaSmokeRollbackRun.includes("/lock") ||
  !betaSmokeRollbackRun.includes("finally") ||
  !betaSmokeRollbackRun.includes("failure cleanup") ||
  betaSmokeRollbackRun.includes("/unlock") ||
  !betaSmokeRollbackRun.includes("Left published beta deploy") ||
  !betaSmokeRollbackRun.includes("pinned it until the next beta publish") ||
  !betaSmokeRollbackRun.includes("/restore")
) {
  issues.push(
    `${reusablePath} must restore the previous beta deploy when a published smoke check fails`,
  );
}

const betaFailureCleanupIf = String(betaFailureCleanupStep?.if ?? "");
const betaFailureCleanupRun = String(betaFailureCleanupStep?.run ?? "");
if (
  betaFailureCleanupIndex <= betaSmokeRollbackIndex ||
  betaFailureCleanupIndex <= parsedCacheVerificationIndex ||
  betaFailureCleanupStep?.id !== "beta_failure_cleanup" ||
  !betaFailureCleanupIf.includes("always()") ||
  !betaFailureCleanupIf.includes("inputs.target == 'beta'") ||
  !betaFailureCleanupIf.includes("failure()") ||
  !betaFailureCleanupRun.includes("baselineDeployId") ||
  !betaFailureCleanupRun.includes("baselineWasLocked") ||
  !betaFailureCleanupRun.includes("/lock") ||
  !betaFailureCleanupRun.includes("Pin") ||
  !betaFailureCleanupRun.includes("current.published_deploy?.id")
) {
  issues.push(
    `${reusablePath} must restore beta deploy pinning after any failed cutover step`,
  );
}

for (const [path, needs] of [
  [productionPath, "deploy"],
  [manageProductionPath, "manage"],
  [promotePath, "promote"],
  [docsProductionPath, "restore-netlify-builds"],
] as const) {
  const document = parsedWorkflows.get(path);
  const handoff = asRecord(asRecord(document?.jobs)?.["handoff-beta"]);
  const permissions = asRecord(handoff?.permissions);
  const handoffScript = String(
    (
      (Array.isArray(handoff?.steps) ? handoff.steps : [])
        .map(asRecord)
        .find((step) => {
          const script = asRecord(step?.with)?.script;
          return (
            typeof script === "string" &&
            script.includes("github.rest.actions.createWorkflowDispatch")
          );
        })?.with as Record<string, unknown> | undefined
    )?.script ?? "",
  );
  const handoffNeeds = handoff?.needs;
  if (
    !(
      handoffNeeds === needs ||
      (Array.isArray(handoffNeeds) && handoffNeeds.includes(needs))
    ) ||
    typeof handoff.if !== "string" ||
    !handoff.if.includes("!cancelled()") ||
    !handoff.if.includes(`needs.${needs}.result == 'success'`) ||
    permissions?.actions !== "write" ||
    permissions?.contents !== "read" ||
    !handoffScript.includes("createWorkflowDispatch") ||
    !handoffScript.includes("deploy-beta-sites-prebuilt.yml") ||
    !handoffScript.includes("source_ref") ||
    !handoffScript.includes("handoff")
  ) {
    issues.push(
      `${path} must requeue the current main source after ${needs} so production cannot permanently evict a beta publish`,
    );
  }
}

const planMigrationStep = reusableSteps.find(
  (step) => step?.name === "Run Plan release migrations",
);
if (
  !String(planMigrationStep?.if ?? "").includes("inputs.target == 'production'")
) {
  issues.push(
    `${reusablePath} must keep the post-build Plan migration production-only`,
  );
}

if (
  productionDiscoverOutputs?.matrix !== "${{ steps.matrix.outputs.matrix }}" ||
  productionJobs?.["record-beta-migration"] ||
  production.includes("complete_fleet") ||
  production.includes("agent-native-beta-migrated")
) {
  issues.push(
    `${productionPath} must not coordinate beta publishing through production migration markers`,
  );
}

const reusableBetaFreshness = reusable;
const firstBetaPublishStart = reusableBetaFreshness.indexOf(
  "name: Publish first beta deploy after freshness verification",
);
const firstBetaPublishEnd = reusableBetaFreshness.indexOf(
  "name: Verify beta source is current after publish",
  firstBetaPublishStart,
);
const firstBetaPublish =
  firstBetaPublishStart >= 0 && firstBetaPublishEnd > firstBetaPublishStart
    ? reusableBetaFreshness.slice(firstBetaPublishStart, firstBetaPublishEnd)
    : "";

const betaFirstPublishFreshnessStart = reusableBetaFreshness.indexOf(
  "name: Verify first beta deploy source immediately before publish",
);
const betaFirstPublishFreshnessStep =
  betaFirstPublishFreshnessStart >= 0 &&
  firstBetaPublishStart > betaFirstPublishFreshnessStart
    ? reusableBetaFreshness.slice(
        betaFirstPublishFreshnessStart,
        firstBetaPublishStart,
      )
    : "";

const betaPostFreshnessStart = reusableBetaFreshness.indexOf(
  "name: Verify beta source is current after publish",
);
const betaPostFreshnessEnd = reusableBetaFreshness.indexOf(
  "name: Delete staged first beta draft",
  betaPostFreshnessStart,
);
const betaPostFreshnessStep =
  betaPostFreshnessStart >= 0 && betaPostFreshnessEnd > betaPostFreshnessStart
    ? reusableBetaFreshness.slice(betaPostFreshnessStart, betaPostFreshnessEnd)
    : "";

// Monotonic, not exact-equality: both post-publish freshness checks must use
// the same ancestor-of-main compare as beta_pre_migration_freshness/
// beta_freshness (check 1), not a hard SHA match — otherwise a run that
// legitimately passed the pre-publish gate gets reverted the moment main
// advances during migration/upload, and the livelock just moves here.
if (
  !betaFirstPublishFreshnessStep.includes("['ahead', 'identical'].includes") ||
  !betaFirstPublishFreshnessStep.includes("compareCommits(") ||
  betaFirstPublishFreshnessStep.includes("sourceRef === mainSha") ||
  !betaFirstPublishFreshnessStep.includes(
    "is no longer on main (main is ${mainSha}); skipping.",
  ) ||
  !betaPostFreshnessStep.includes("['ahead', 'identical'].includes") ||
  !betaPostFreshnessStep.includes("compareCommits(") ||
  betaPostFreshnessStep.includes("sourceRef === mainSha") ||
  !betaPostFreshnessStep.includes(
    "is no longer on main (main is ${mainSha}); reverting.",
  )
) {
  issues.push(
    `${reusablePath} beta_first_publish_freshness and beta_post_freshness must apply the same monotonic ancestor-of-main policy as the pre-publish freshness checks`,
  );
}
if (
  reusableBetaFreshness.includes("allowPinnedRecovery") ||
  !reusableBetaFreshness.includes(
    "Beta source_ref must be a full 40-character commit SHA.",
  ) ||
  !reusableBetaFreshness.includes(
    "Beta source ${sourceSha} is not an ancestor of main ${mainSha}",
  ) ||
  !reusableBetaFreshness.includes(
    "Direct beta dispatch is unsupported; use deploy-beta-sites-prebuilt.yml.",
  ) ||
  !reusableBetaFreshness.includes(
    "Netlify beta site has no published deploy",
  ) ||
  !reusableBetaFreshness.includes(
    "Uploading the first beta deploy as a draft until its source is revalidated.",
  ) ||
  !reusableBetaFreshness.includes(
    "Verify first beta deploy source immediately before publish",
  ) ||
  !reusableBetaFreshness.includes(
    "Publish first beta deploy after freshness verification",
  ) ||
  !firstBetaPublish.includes("id: beta_first_publish") ||
  !firstBetaPublish.includes("--prod") ||
  firstBetaPublish.includes("/restore") ||
  !firstBetaPublish.includes(
    "Wait for first beta production deploy to publish",
  ) ||
  !firstBetaPublish.includes("id: beta_first_publish_wait") ||
  !firstBetaPublish.includes("Netlify first beta production deploy status") ||
  !firstBetaPublish.includes(
    "did not become ready and published within 30 minutes",
  ) ||
  !firstBetaPublish.includes("compare_status") ||
  firstBetaPublish.includes('"${main_sha,,}" != "${SOURCE_REF,,}"') ||
  !reusableBetaFreshness.includes("id: beta_first_publish_reconcile") ||
  !reusableBetaFreshness.includes(
    "steps.beta_first_publish.outputs.deploy_id || steps.beta_first_publish_reconcile.outputs.deploy_id",
  ) ||
  !reusableBetaFreshness.includes("Recovered first beta production deploy") ||
  !reusableBetaFreshness.includes("Netlify published unrelated deploy") ||
  reusableBetaFreshness.includes(
    "DEPLOY_ID: ${{ steps.beta_first_publish.outputs.deploy_id || steps.deploy.outputs.deploy_id }}",
  ) ||
  !reusableBetaFreshness.includes("Delete staged first beta draft") ||
  !reusableBetaFreshness.includes("id: beta_draft_cleanup") ||
  !reusableBetaFreshness.includes("DRAFT_DEPLOY_ID") ||
  !reusableBetaFreshness.includes(
    "Netlify staged beta draft ${draftId} deletion",
  ) ||
  !reusableBetaFreshness.includes(
    "Refusing to delete staged beta draft ${draftId} because Netlify published it.",
  ) ||
  !reusableBetaFreshness.includes("cancellationDeadline") ||
  !reusableBetaFreshness.includes(
    "staged beta draft ${draftId} cancellation status",
  ) ||
  !reusableBetaFreshness.includes(
    "Canceled and deleted staged beta draft ${draftId}.",
  ) ||
  !reusableBetaFreshness.includes(
    "did not become terminal after cancellation",
  ) ||
  !reusableBetaFreshness.includes(
    "DEPLOY_URL: ${{ steps.beta_first_publish.outputs.deploy_url || steps.beta_first_publish_reconcile.outputs.deploy_url || (steps.previous.outputs.published_deploy_id != '' && steps.deploy.outputs.deploy_url) }}",
  ) ||
  !reusableBetaFreshness.includes(
    "First publishes are staged as drafts and only published after a current-main check",
  ) ||
  reusableBetaFreshness.includes("requested || 'beta'") ||
  !reusableBetaFreshness.includes(
    "Verify beta source is current immediately before upload",
  ) ||
  !reusableBetaFreshness.includes("published_deploy_source_ref") ||
  !reusableBetaFreshness.includes("not on main") ||
  !reusableBetaFreshness.includes("is already newer") ||
  !reusableBetaFreshness.includes("['ahead', 'identical'].includes") ||
  reusableBetaFreshness.includes("mainSha.toLowerCase() === sourceRef") ||
  !reusableBetaFreshness.includes(
    "Verify beta source is current after publish",
  ) ||
  !reusableBetaFreshness.includes(
    "always() && inputs.target == 'beta' && inputs.deploy",
  ) ||
  !reusableBetaFreshness.includes("steps.deploy.outputs.deploy_id != ''") ||
  !reusableBetaFreshness.includes(
    "steps.beta_post_freshness.outputs.current == 'false'",
  ) ||
  !reusableBetaFreshness.includes(
    "steps.beta_post_freshness.outcome == 'failure'",
  ) ||
  !reusableBetaFreshness.includes(
    "steps.beta_first_publish_freshness.outcome == 'failure'",
  ) ||
  !reusableBetaFreshness.includes(
    "steps.beta_first_publish_freshness.outputs.current == 'false'",
  ) ||
  !reusableBetaFreshness.includes(
    "steps.beta_first_publish_wait.outcome == 'failure'",
  ) ||
  !reusableBetaFreshness.includes("id: deploy_wait") ||
  !reusableBetaFreshness.includes(
    "Netlify beta deploy ${process.env.DEPLOY_ID} was superseded by unrelated published deploy",
  ) ||
  !reusableBetaFreshness.includes("steps.deploy_wait.outcome == 'failure'") ||
  !reusableBetaFreshness.includes("Revert stale beta deploy") ||
  !reusableBetaFreshness.includes(
    "/sites/${siteId}/deploys/${previousId}/restore",
  ) ||
  !reusableBetaFreshness.includes("/deploys/${deployId}/cancel") ||
  !reusableBetaFreshness.includes("cancellationRequested") ||
  !reusableBetaFreshness.includes(
    "Netlify beta freshness restore precondition",
  ) ||
  !reusableBetaFreshness.includes("const restoredDeployId = restored?.id") ||
  !reusableBetaFreshness.includes(
    "current.published_deploy?.id === restoredDeployId",
  ) ||
  !reusableBetaFreshness.includes(
    "Keep this job in the per-site concurrency group until Netlify",
  ) ||
  !reusableBetaFreshness.includes("cancellationRejected") ||
  !reusableBetaFreshness.includes("deletionRequested") ||
  !reusableBetaFreshness.includes('method: "DELETE"') ||
  !reusableBetaFreshness.includes(
    "Netlify stale beta deploy ${deployId} deletion",
  ) ||
  !reusableBetaFreshness.includes("Fail after beta freshness verification") ||
  reusableBetaFreshness.includes(
    "did not settle before the five-minute cleanup deadline",
  ) ||
  !reusableBetaFreshness.includes("PREVIOUS_DEPLOY_ID") ||
  !reusableBetaFreshness.includes("const publishedDeployId") ||
  !reusableBetaFreshness.includes(
    "keeping the beta queue occupied until the stale deploy is non-publishable",
  ) ||
  !reusableBetaFreshness.includes(
    "steps.previous.outputs.published_deploy_id != ''",
  ) ||
  !reusableBetaFreshness.includes("TARGET: ${{ inputs.target }}") ||
  !reusableBetaFreshness.includes("PUBLISH_STARTED_AT") ||
  !reusableBetaFreshness.includes("DEPLOY_MESSAGE") ||
  !reusableBetaFreshness.includes(
    "first beta production deploy reconciliation",
  ) ||
  !reusableBetaFreshness.includes("Could not parse Netlify CLI output") ||
  !reusableBetaFreshness.includes("deploy.commit_ref")
) {
  issues.push(
    `${reusablePath} must reject stale beta sources before upload and revert accepted stale deploys`,
  );
}
if (
  !betaResolveSourceScript.includes(
    "const comparison = await github.rest.repos.compareCommits({",
  ) ||
  !betaResolveSourceScript.includes(
    "source_ref ${sourceSha} is not an ancestor of main ${mainSha}.",
  )
) {
  issues.push(`${betaPath} must reject manual source_ref values outside main`);
}

const netlifyCliSaveIndex = parsedStepIndex("Save the pinned Netlify CLI");
const netlifyCliSave = reusableSteps[netlifyCliSaveIndex];
const firstRepoInstallIndex = reusableSteps.findIndex((step) =>
  String(step?.run ?? "").includes("pnpm install"),
);
if (
  netlifyCliSaveIndex < 0 ||
  !String(netlifyCliSave?.if ?? "").includes("inputs.target != 'preview'") ||
  !String(asRecord(netlifyCliSave?.with)?.path ?? "").startsWith("~/") ||
  firstRepoInstallIndex < 0 ||
  netlifyCliSaveIndex > firstRepoInstallIndex
) {
  issues.push(
    `${reusablePath} must save the Netlify CLI cache outside the checkout, before any repo install, and never from preview runs`,
  );
}

if (issues.length) {
  for (const issue of issues) console.error(`::error::${issue}`);
  process.exit(1);
}

console.log(
  "Netlify prebuilt workflows preserve context and publish serialization.",
);
