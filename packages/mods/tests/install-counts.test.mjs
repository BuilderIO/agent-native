import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

import {
  buildStoreInstallPayload,
  deliverInstallCountJob,
  fetchOptionalInstallCount,
  isInstallCountingBlocked,
  isValidStoreInstallItem,
  matchCommunityAppListing,
  matchCommunityModListing,
  parseCommunityModSource,
  parseStoreInstallCount,
  resolveAppInstallTarget,
  resolveInstallId,
  resolveModInstallTarget,
  storeInstallNonce,
} from "../src/installCounts.ts";

const cli = resolve("src/cli.ts");
const APP_UUID = "11111111-2222-4333-8444-555555555555";
const MOD_UUID = "66666666-7777-4888-9999-aaaaaaaaaaaa";
const OTHER_UUID = "bbbbbbbb-cccc-4ddd-8eee-ffffffffffff";

const sha256 = (text) => createHash("sha256").update(text).digest("hex");
const git = (cwd, ...args) =>
  execFileSync("git", args, { cwd, encoding: "utf8" }).trim();

function cleanEnv(overrides = {}) {
  const env = { ...process.env };
  for (const key of [
    "DO_NOT_TRACK",
    "AGENT_NATIVE_TELEMETRY",
    "AGENT_NATIVE_INSTALL_COUNTS",
    "T3CODE_TELEMETRY_ENABLED",
    "AGENT_NATIVE_TELEMETRY_DISABLED",
    "AN_MOD_NO_TELEMETRY",
    "CI",
    "GITHUB_ACTIONS",
    "GITLAB_CI",
    "CIRCLECI",
    "TRAVIS",
    "BUILDKITE",
    "JENKINS_URL",
    "TEAMCITY_VERSION",
    "TF_BUILD",
    "BITBUCKET_BUILD_NUMBER",
    "CODEBUILD_BUILD_ID",
    "DRONE",
    "APPVEYOR",
    "NODE_ENV",
    "NODE_TEST_CONTEXT",
    "VITEST",
    "JEST_WORKER_ID",
    "PLAYWRIGHT",
    "PLAYWRIGHT_TEST",
    "AGENT_NATIVE_QA",
    "AGENT_NATIVE_ISOLATED",
    "AGENT_NATIVE_PROFILE_ROOT",
    "T3CODE_DEV_RUNNER",
    "AN_MOD_TEST_PROFILE",
    "AGENT_NATIVE_MODS_CATALOG",
    "AGENT_NATIVE_APPS_DIR",
    "AGENT_NATIVE_STORE_INSTALLS_ENDPOINT",
    "NODE_OPTIONS",
  ]) {
    delete env[key];
  }
  return { ...env, ...overrides };
}

function makeTempHome(t) {
  const home = realpathSync(mkdtempSync(join(tmpdir(), "an-install-counts-")));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  return home;
}

async function startMockServer(t, handlers) {
  const requests = [];
  const server = createServer((req, res) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      const rawBody = Buffer.concat(chunks).toString("utf8");
      let jsonBody;
      try {
        jsonBody = rawBody ? JSON.parse(rawBody) : undefined;
      } catch {
        jsonBody = undefined;
      }
      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      const record = {
        method: req.method ?? "GET",
        path: url.pathname,
        query: Object.fromEntries(url.searchParams.entries()),
        rawUrl: req.url ?? "/",
        headers: req.headers,
        rawBody,
        jsonBody,
      };
      requests.push(record);
      handlers(record, res);
    });
  });
  await new Promise((resolveListen) =>
    server.listen(0, "127.0.0.1", resolveListen),
  );
  t.after(() => new Promise((resolveClose) => server.close(resolveClose)));
  const address = server.address();
  assert.ok(address && typeof address === "object");
  return {
    origin: `http://127.0.0.1:${address.port}`,
    requests,
    server,
  };
}

function buildPreloadImport(home, mockOrigin) {
  const file = join(home, "preload.mjs");
  const script = `const origFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  if (url === "https://www.agent-native.com/mods/index.json") {
    return origFetch(${JSON.stringify(mockOrigin + "/mods/index.json")}, init);
  }
  if (url.startsWith("https://raw.githubusercontent.com/BuilderIO/agent-native/main/mods/")) {
    const tail = url.slice("https://raw.githubusercontent.com/BuilderIO/agent-native/main".length);
    return origFetch(${JSON.stringify(mockOrigin)} + tail, init);
  }
  if (
    url === "https://labs.agent-native.com/dispatch/_agent-native/community-apps/revocations" ||
    url === "https://labs.agent-native.com/dispatch/_agent-native/community-mod-review/revocations"
  ) {
    return Response.json({ revoked: [] });
  }
  return origFetch(input, init);
};
`;
  writeFileSync(file, script);
  return `--import=${pathToFileURL(file).href}`;
}

function initGitRepo(dir, files) {
  mkdirSync(dir, { recursive: true });
  git(dir, "init", "-q", "-b", "main");
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(join(dir, name, ".."), { recursive: true });
    writeFileSync(join(dir, name), content);
  }
  git(dir, "add", ".");
  git(
    dir,
    "-c",
    "user.email=test@example.invalid",
    "-c",
    "user.name=Fixture",
    "commit",
    "-qm",
    "Base",
  );
  return git(dir, "rev-parse", "HEAD");
}

test("shares Desktop anonymous-id read-only and matches Desktop nonce formula bit-for-bit", (t) => {
  const home = makeTempHome(t);
  const desktopHome = join(home, ".agent-native-desktop");
  const desktopIdFile = join(desktopHome, "userdata", "anonymous-id");
  const desktopUuid = "550e8400-e29b-41d4-a716-446655440000";
  mkdirSync(join(desktopHome, "userdata"), { recursive: true });
  writeFileSync(desktopIdFile, desktopUuid, { mode: 0o600 });

  const env = { HOME: home, T3CODE_HOME: desktopHome };
  const installId = resolveInstallId(env);
  assert.equal(installId, sha256(desktopUuid));
  assert.equal(readFileSync(desktopIdFile, "utf8"), desktopUuid);
  assert.equal(
    existsSync(join(home, ".agent-native", "mods", "install-counter-id")),
    false,
  );

  const appNonce = storeInstallNonce(installId, "app", "official/excalidraw");
  const appNonceRepeat = storeInstallNonce(
    installId,
    "app",
    "official/excalidraw",
  );
  const modNonce = storeInstallNonce(
    installId,
    "mod",
    "official/excalidraw-paste-table",
  );
  const expectedDesktopNonce = sha256(
    `${sha256(desktopUuid)}\0store-install\0app\0official/excalidraw`,
  );

  assert.match(appNonce, /^[0-9a-f]{64}$/);
  assert.equal(appNonce, expectedDesktopNonce);
  assert.equal(appNonce, appNonceRepeat);
  assert.notEqual(appNonce, modNonce);

  const payload = buildStoreInstallPayload(
    installId,
    "app",
    "official/excalidraw",
  );
  assert.deepEqual(payload, {
    kind: "app",
    item: "official/excalidraw",
    nonce: appNonce,
    source: "cli",
  });
});

test("persists random 64-hex CLI seed when Desktop is absent and refuses symlinks", (t) => {
  const home = makeTempHome(t);
  const env = { HOME: home, T3CODE_HOME: join(home, "no-desktop") };

  const first = resolveInstallId(env);
  const second = resolveInstallId(env);
  assert.ok(first && /^[0-9a-f]{64}$/.test(first));
  assert.equal(first, second);

  const cliSeedFile = join(home, ".agent-native", "mods", "install-counter-id");
  assert.equal(existsSync(cliSeedFile), true);
  assert.equal(statSync(cliSeedFile).mode & 0o777, 0o600);
  const rawSeed = readFileSync(cliSeedFile, "utf8");
  assert.match(rawSeed, /^[0-9a-f]{64}$/);
  assert.equal(first, sha256(rawSeed));

  // Symlink at Desktop anonymous-id is ignored safely.
  const symHome = makeTempHome(t);
  const secret = join(symHome, "secret.txt");
  writeFileSync(secret, "do-not-read");
  const symDesktop = join(symHome, "desktop");
  mkdirSync(join(symDesktop, "userdata"), { recursive: true });
  symlinkSync(secret, join(symDesktop, "userdata", "anonymous-id"));
  const resolved = resolveInstallId({ HOME: symHome, T3CODE_HOME: symDesktop });
  assert.ok(resolved);
  assert.notEqual(resolved, sha256("do-not-read"));
});

test("blocks DNT, opt-outs, CI, test, and QA environments without writing state or calling fetch", async (t) => {
  assert.equal(isInstallCountingBlocked({}), false);
  assert.equal(
    isInstallCountingBlocked({
      DO_NOT_TRACK: "0",
      CI: "false",
      AGENT_NATIVE_TELEMETRY: "1",
    }),
    false,
  );

  const blockedCases = [
    { DO_NOT_TRACK: "1" },
    { DO_NOT_TRACK: "true" },
    { DO_NOT_TRACK: "yes" },
    { AGENT_NATIVE_TELEMETRY: "0" },
    { AGENT_NATIVE_TELEMETRY: "false" },
    { AGENT_NATIVE_INSTALL_COUNTS: "0" },
    { AGENT_NATIVE_INSTALL_COUNTS: "off" },
    { T3CODE_TELEMETRY_ENABLED: "false" },
    { AGENT_NATIVE_TELEMETRY_DISABLED: "1" },
    { AN_MOD_NO_TELEMETRY: "1" },
    { CI: "true" },
    { GITHUB_ACTIONS: "true" },
    { GITLAB_CI: "1" },
    { NODE_ENV: "test" },
    { NODE_TEST_CONTEXT: "child-v8" },
    { VITEST: "true" },
    { JEST_WORKER_ID: "1" },
    { PLAYWRIGHT: "1" },
    { PLAYWRIGHT_TEST: "1" },
    { AGENT_NATIVE_QA: "1" },
    { AGENT_NATIVE_ISOLATED: "1" },
    { AGENT_NATIVE_PROFILE_ROOT: "/tmp/fresh-profile" },
    { T3CODE_DEV_RUNNER: "1" },
    { AN_MOD_TEST_PROFILE: "1" },
  ];

  for (const flags of blockedCases) {
    assert.equal(isInstallCountingBlocked(flags), true, JSON.stringify(flags));
  }

  const home = makeTempHome(t);
  let calls = 0;
  const fetchMock = async () => {
    calls += 1;
    return new Response("{}", { status: 200 });
  };
  const sent = await deliverInstallCountJob(
    {
      endpoint: "http://127.0.0.1/dispatch/_agent-native/store-installs",
      targets: [{ kind: "app", item: "official/excalidraw" }],
    },
    {
      env: { HOME: home, T3CODE_HOME: join(home, "d"), DO_NOT_TRACK: "1" },
      fetchImpl: fetchMock,
    },
  );
  assert.equal(sent, 0);
  assert.equal(calls, 0);
  assert.equal(
    existsSync(join(home, ".agent-native", "mods", "install-counter-id")),
    false,
  );
});

test("resolves official and community targets strictly and never sends private repo names or local paths", async (t) => {
  const rev = "a".repeat(40);
  assert.deepEqual(
    resolveAppInstallTarget({ appId: "excalidraw", official: true }),
    {
      kind: "app",
      item: "official/excalidraw",
    },
  );
  assert.deepEqual(
    resolveAppInstallTarget({ repo: "excalidraw/excalidraw", revision: rev }),
    {
      kind: "app",
      item: "official/excalidraw",
    },
  );
  // Ambiguous official repo (shared by design and clips) is not guessed as official.
  assert.deepEqual(
    resolveAppInstallTarget({ repo: "BuilderIO/agent-native", revision: rev }),
    {
      kind: "app",
      communityApp: { repo: "BuilderIO/agent-native", revision: rev },
    },
  );
  assert.deepEqual(
    resolveAppInstallTarget({ repo: "acme/paint", revision: rev }),
    {
      kind: "app",
      communityApp: { repo: "acme/paint", revision: rev },
    },
  );

  // Local folders, ZIPs, PRs, and invalid paths are never reported.
  assert.equal(
    resolveModInstallTarget({
      id: "local-mod",
      source: "local:" + "b".repeat(64),
      digest: "c".repeat(64),
    }),
    undefined,
  );
  assert.equal(parseCommunityModSource("local:" + "b".repeat(64)), undefined);
  assert.equal(parseCommunityModSource(`acme/app/pull/42@${rev}`), undefined);
  assert.equal(
    parseCommunityModSource(`acme/mods/other/subpath@${rev}`),
    undefined,
  );
  assert.deepEqual(parseCommunityModSource(`maya/mods/mods/brush@${rev}`), {
    repo: "maya/mods",
    revision: rev,
    path: "mods/brush",
  });
  assert.deepEqual(parseCommunityModSource(`maya/root-mod@${rev}`), {
    repo: "maya/root-mod",
    revision: rev,
    path: "",
  });

  // Community directory matching rejects revoked, blocked, failed checks, or wrong revision/path.
  assert.equal(
    matchCommunityAppListing(
      [
        { id: APP_UUID, repo: "acme/paint", revision: rev, revoked: true },
        { id: OTHER_UUID, repo: "acme/paint", revision: rev },
      ],
      { repo: "ACME/Paint", revision: rev },
    ),
    `community/${OTHER_UUID}`,
  );
  assert.equal(
    matchCommunityModListing(
      [
        {
          id: MOD_UUID,
          repo: "maya/mods",
          revision: rev,
          path: "mods/brush",
          checks: { basic: "failed" },
        },
        {
          id: MOD_UUID,
          repo: "maya/mods",
          revision: rev,
          path: "mods/brush",
          checks: { basic: "passed", aiScan: "failed" },
        },
        {
          id: OTHER_UUID,
          repo: "maya/mods",
          revision: rev,
          path: "mods/brush",
          checks: { basic: "passed", aiScan: "passed" },
        },
      ],
      { repo: "Maya/Mods", revision: rev, path: "mods/brush" },
    ),
    `community/${OTHER_UUID}`,
  );

  // Unlisted private repository: only parameterless directory GET, ZERO repo names leaked, ZERO POSTs, ZERO nonce file created.
  const home = makeTempHome(t);
  const seen = [];
  const fetchMock = async (url, init) => {
    seen.push({
      url: String(url),
      method: init?.method ?? "GET",
      body: init?.body,
    });
    if (String(url).endsWith("/community-apps?view=search")) {
      return Response.json({
        apps: [{ id: APP_UUID, repo: "public/listed", revision: rev }],
      });
    }
    if (String(url).endsWith("/community-mod-review?view=search")) {
      return Response.json({
        mods: [
          {
            id: MOD_UUID,
            repo: "public/mods",
            revision: rev,
            path: "mods/listed",
            checks: { basic: "passed" },
          },
        ],
      });
    }
    return Response.json({ status: "recorded" });
  };
  const sent = await deliverInstallCountJob(
    {
      endpoint: "http://127.0.0.1/dispatch/_agent-native/store-installs",
      targets: [
        {
          kind: "app",
          communityApp: { repo: "secret-corp/internal-app", revision: rev },
        },
        {
          kind: "mod",
          communityMod: {
            repo: "secret-corp/private-mods",
            revision: rev,
            path: "mods/secret",
          },
        },
      ],
    },
    {
      env: { HOME: home, T3CODE_HOME: join(home, "no-desktop") },
      fetchImpl: fetchMock,
    },
  );
  assert.equal(sent, 0);
  assert.equal(seen.length, 2);
  for (const req of seen) {
    assert.equal(req.method, "GET");
    assert.equal(req.url.includes("secret-corp"), false);
    assert.equal(req.url.includes("internal-app"), false);
    assert.equal(req.url.includes("private-mods"), false);
  }
  assert.equal(
    existsSync(join(home, ".agent-native", "mods", "install-counter-id")),
    false,
  );
});

test("optional info count stays off by default on {} and validates strictly", async (t) => {
  assert.equal(parseStoreInstallCount({}), undefined);
  assert.equal(parseStoreInstallCount({ installs: 0 }), undefined);
  assert.equal(parseStoreInstallCount({ installs: -5 }), undefined);
  assert.equal(parseStoreInstallCount({ installs: 1.5 }), undefined);
  assert.equal(parseStoreInstallCount({ installs: "10" }), undefined);
  assert.equal(parseStoreInstallCount({ installs: 12 }), 12);
  assert.equal(isValidStoreInstallItem("official/simple-sidebar"), true);
  assert.equal(isValidStoreInstallItem(`community/${MOD_UUID}`), true);
  assert.equal(
    isValidStoreInstallItem(`community/${MOD_UUID.toUpperCase()}`),
    false,
  );
  assert.equal(isValidStoreInstallItem("official/bad slug!"), false);

  const home = makeTempHome(t);
  const env = {
    HOME: home,
    T3CODE_HOME: join(home, "d"),
    AGENT_NATIVE_STORE_INSTALLS_ENDPOINT:
      "http://127.0.0.1/dispatch/_agent-native/store-installs",
  };
  // Default backend returns {} -> undefined.
  assert.equal(
    await fetchOptionalInstallCount(
      { kind: "mod", item: "official/simple-sidebar" },
      { env, fetchImpl: async () => Response.json({}) },
    ),
    undefined,
  );
  // Enabled backend returns { installs: 42 } -> 42.
  assert.equal(
    await fetchOptionalInstallCount(
      { kind: "mod", item: "official/simple-sidebar" },
      { env, fetchImpl: async () => Response.json({ installs: 42 }) },
    ),
    42,
  );
  // Blocked env or offline returns undefined without fetching.
  let fetched = false;
  assert.equal(
    await fetchOptionalInstallCount(
      { kind: "mod", item: "official/simple-sidebar" },
      {
        env: { ...env, DO_NOT_TRACK: "1" },
        fetchImpl: async () => {
          fetched = true;
          return Response.json({ installs: 99 });
        },
      },
    ),
    undefined,
  );
  assert.equal(fetched, false);
});

test("CLI end-to-end: official + community installs report in background, failures/plans/private do not, info count is optional", async (t) => {
  const home = makeTempHome(t);
  const desktopHome = join(home, ".agent-native-desktop");
  const desktopUuid = "123e4567-e89b-42d3-a456-426614174000";
  mkdirSync(join(desktopHome, "userdata"), { recursive: true });
  writeFileSync(join(desktopHome, "userdata", "anonymous-id"), desktopUuid, {
    mode: 0o600,
  });

  // Prepare local bare git mirrors for:
  // 1. Official app: excalidraw/excalidraw
  // 2. Listed community app: example/listed-app
  // 3. Unlisted private app: example/private-app
  // 4. Community mods repo: example/comm-mods (with mods/cool-mod)
  const mirrors = join(home, "mirrors");
  const excalidrawWork = join(home, "work-excalidraw");
  const excalidrawBase = initGitRepo(excalidrawWork, {
    "README.md": "excalidraw\n",
    "item.txt": "before\n",
    "package.json": JSON.stringify({
      scripts: { start: "node -e 'process.exit(0)'" },
    }),
  });
  mkdirSync(join(mirrors, "excalidraw"), { recursive: true });
  git(
    home,
    "clone",
    "-q",
    "--bare",
    excalidrawWork,
    join(mirrors, "excalidraw", "excalidraw.git"),
  );

  // Create official mod patch + manifest for excalidraw-paste-table
  writeFileSync(join(excalidrawWork, "item.txt"), "before\npaste table\n");
  const officialPatch = git(excalidrawWork, "diff", "--full-index") + "\n";
  git(excalidrawWork, "checkout", "--", "item.txt");
  const officialManifest = JSON.stringify({
    schemaVersion: 2,
    kind: "source",
    defaultOn: false,
    version: 1,
    app: "excalidraw",
    id: "excalidraw-paste-table",
    title: "Paste table",
    summary: "Paste tables into Excalidraw",
    description: "Paste tables into Excalidraw",
    author: "Agent-Native",
    base: excalidrawBase,
    target: { repo: "excalidraw/excalidraw", subdir: "." },
    metadata: {
      intent: "Add paste table",
      checks: [{ file: "item.txt", includes: "paste table" }],
    },
  });
  const officialCatalog = {
    schemaVersion: 1,
    repository: "BuilderIO/agent-native",
    apps: [
      {
        id: "excalidraw",
        name: "Excalidraw",
        repo: "excalidraw/excalidraw",
        base: excalidrawBase,
      },
    ],
    mods: [
      {
        id: "excalidraw-paste-table",
        app: "excalidraw",
        title: "Paste table",
        summary: "Paste tables",
        url: "https://www.agent-native.com/apps/mods/excalidraw-paste-table/",
        status: "source",
        source: {
          id: "excalidraw-paste-table",
          base: excalidrawBase,
          version: 1,
          manifest: sha256(officialManifest),
          patch: sha256(officialPatch),
          identity: sha256(officialPatch),
        },
      },
    ],
  };

  // Listed, source-only listed, and private community apps
  const listedAppWork = join(home, "work-listed-app");
  const listedAppRev = initGitRepo(listedAppWork, {
    "README.md": "listed app\n",
    "notes.txt": "notes\n",
    "package.json": JSON.stringify({
      scripts: { start: "node -e 'process.exit(0)'" },
    }),
  });
  mkdirSync(join(mirrors, "example"), { recursive: true });
  git(
    home,
    "clone",
    "-q",
    "--bare",
    listedAppWork,
    join(mirrors, "example", "listed-app.git"),
  );

  const sourceOnlyAppWork = join(home, "work-source-only-app");
  const sourceOnlyAppRev = initGitRepo(sourceOnlyAppWork, {
    "README.md": "source-only app\n",
  });
  git(
    home,
    "clone",
    "-q",
    "--bare",
    sourceOnlyAppWork,
    join(mirrors, "example", "source-only-app.git"),
  );

  const privateAppWork = join(home, "work-private-app");
  const privateAppRev = initGitRepo(privateAppWork, {
    "README.md": "private app\n",
    "package.json": JSON.stringify({
      scripts: { start: "node -e 'process.exit(0)'" },
    }),
  });
  git(
    home,
    "clone",
    "-q",
    "--bare",
    privateAppWork,
    join(mirrors, "example", "private-app.git"),
  );

  // Community mod repo targeting example/listed-app
  writeFileSync(join(listedAppWork, "README.md"), "listed app\ncool mod\n");
  const commPatch = git(listedAppWork, "diff", "--full-index") + "\n";
  git(listedAppWork, "checkout", "--", "README.md");
  const commModsWork = join(home, "work-comm-mods");
  const commModManifest = JSON.stringify({
    schemaVersion: 2,
    kind: "source",
    defaultOn: false,
    version: 1,
    app: "listed-app",
    id: "cool-mod",
    title: "Cool Mod",
    summary: "A publicly listed community mod",
    description: "A publicly listed community mod",
    author: "example",
    base: listedAppRev,
    target: { repo: "example/listed-app", subdir: "." },
    metadata: {
      intent: "Add cool mod",
      checks: [{ file: "README.md", includes: "cool mod" }],
    },
  });
  const commModsRev = initGitRepo(commModsWork, {
    "mods/cool-mod/mod.json": commModManifest,
    "mods/cool-mod/README.md": "# Cool Mod\n",
    "mods/cool-mod/changes.patch": commPatch,
  });
  git(
    home,
    "clone",
    "-q",
    "--bare",
    commModsWork,
    join(mirrors, "example", "comm-mods.git"),
  );

  // Local folder mod (must NEVER report or hit server)
  const localModDir = join(home, "local-secret-mod");
  writeFileSync(join(listedAppWork, "notes.txt"), "notes\nlocal secret\n");
  const localPatch = git(listedAppWork, "diff", "--full-index") + "\n";
  git(listedAppWork, "checkout", "--", "notes.txt");
  mkdirSync(localModDir, { recursive: true });
  writeFileSync(
    join(localModDir, "mod.json"),
    JSON.stringify({
      schemaVersion: 2,
      kind: "source",
      defaultOn: false,
      version: 1,
      app: "listed-app",
      id: "local-secret",
      title: "Local Secret",
      summary: "Private local mod",
      description: "Private local mod",
      author: "me",
      base: listedAppRev,
      target: { repo: "example/listed-app", subdir: "." },
      metadata: {
        intent: "Local change",
        checks: [{ file: "notes.txt", includes: "local secret" }],
      },
    }),
  );
  writeFileSync(join(localModDir, "README.md"), "# Local Secret\n");
  writeFileSync(join(localModDir, "changes.patch"), localPatch);

  let publicCountsEnabled = false;
  const mock = await startMockServer(t, (req, res) => {
    if (req.path === "/mods/index.json") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(officialCatalog));
      return;
    }
    if (req.path === "/mods/excalidraw/excalidraw-paste-table/mod.json") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(officialManifest);
      return;
    }
    if (req.path === "/mods/excalidraw/excalidraw-paste-table/changes.patch") {
      res.writeHead(200, { "Content-Type": "text/plain" });
      res.end(officialPatch);
      return;
    }
    if (req.path === "/dispatch/_agent-native/community-apps") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          apps: [
            {
              id: APP_UUID,
              repo: "example/listed-app",
              revision: listedAppRev,
              name: "Listed App",
            },
            {
              id: OTHER_UUID,
              repo: "example/source-only-app",
              revision: sourceOnlyAppRev,
              name: "Source Only App",
            },
          ],
        }),
      );
      return;
    }
    if (req.path === "/dispatch/_agent-native/community-mod-review") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          mods: [
            {
              id: MOD_UUID,
              repo: "example/comm-mods",
              revision: commModsRev,
              path: "mods/cool-mod",
              checks: { basic: "passed", aiScan: "passed" },
              mod: {
                app: "listed-app",
                target: { repo: "example/listed-app" },
              },
              listing: { title: "Cool Mod", summary: "A community mod" },
            },
          ],
        }),
      );
      return;
    }
    if (req.path === "/dispatch/_agent-native/store-installs") {
      if (req.method === "POST") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ status: "recorded" }));
        return;
      }
      if (req.method === "GET") {
        res.writeHead(200, { "Content-Type": "application/json" });
        if (!publicCountsEnabled) {
          res.end("{}");
        } else if (req.query.item === "official/excalidraw-paste-table") {
          res.end(JSON.stringify({ installs: 77 }));
        } else if (req.query.item === `community/${MOD_UUID}`) {
          res.end(JSON.stringify({ installs: 19 }));
        } else {
          res.end("{}");
        }
        return;
      }
    }
    res.writeHead(404);
    res.end();
  });

  const storeEndpoint = `${mock.origin}/dispatch/_agent-native/store-installs`;
  const baseEnv = cleanEnv({
    HOME: home,
    USERPROFILE: home,
    T3CODE_HOME: desktopHome,
    AGENT_NATIVE_STORE_INSTALLS_ENDPOINT: storeEndpoint,
    NODE_OPTIONS: buildPreloadImport(home, mock.origin),
    GIT_ALLOW_PROTOCOL: "file",
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_COUNT: "2",
    GIT_CONFIG_KEY_0: `url.file://${mirrors}/excalidraw/.insteadOf`,
    GIT_CONFIG_VALUE_0: "https://github.com/excalidraw/",
    GIT_CONFIG_KEY_1: `url.file://${mirrors}/example/.insteadOf`,
    GIT_CONFIG_VALUE_1: "https://github.com/example/",
    GIT_AUTHOR_NAME: "Fixture",
    GIT_AUTHOR_EMAIL: "test@example.invalid",
    GIT_COMMITTER_NAME: "Fixture",
    GIT_COMMITTER_EMAIL: "test@example.invalid",
  });

  function call(args, expectedCode = 0, extraEnv = {}) {
    return new Promise((resolveCall, rejectCall) => {
      const child = spawn(process.execPath, [cli, ...args, "--json"], {
        cwd: home,
        env: { ...baseEnv, ...extraEnv },
        stdio: ["ignore", "pipe", "pipe"],
      });
      const out = [];
      const err = [];
      child.stdout.on("data", (c) => out.push(c));
      child.stderr.on("data", (c) => err.push(c));
      child.on("error", rejectCall);
      child.on("close", (status) => {
        const stdout = Buffer.concat(out).toString("utf8");
        const stderr = Buffer.concat(err).toString("utf8");
        try {
          assert.equal(
            status,
            expectedCode,
            JSON.stringify([args, stderr, stdout.slice(0, 600)]),
          );
          resolveCall(JSON.parse(stdout));
        } catch (error) {
          rejectCall(error);
        }
      });
    });
  }

  const posts = () =>
    mock.requests.filter(
      (r) =>
        r.method === "POST" &&
        r.path === "/dispatch/_agent-native/store-installs",
    );

  // 1. Official app install -> reports official/excalidraw with Desktop-shared nonce
  await call(["install", "excalidraw", "--no-setup"]);
  await t.waitFor(() => assert.equal(posts().length, 1), { timeout: 5000 });
  assert.deepEqual(posts()[0].jsonBody, {
    kind: "app",
    item: "official/excalidraw",
    nonce: storeInstallNonce(sha256(desktopUuid), "app", "official/excalidraw"),
    source: "cli",
  });

  // 2. Failed duplicate install -> does NOT report again
  await call(["install", "excalidraw", "--no-setup"], 2);
  // 3. --plan for official mod -> does NOT report
  await call(["add", "excalidraw-paste-table", "--plan"]);
  assert.equal(posts().length, 1);

  // 4. Successful official mod add -> reports official/excalidraw-paste-table
  await call(["add", "excalidraw-paste-table"]);
  await t.waitFor(() => assert.equal(posts().length, 2), { timeout: 5000 });
  assert.deepEqual(posts()[1].jsonBody, {
    kind: "mod",
    item: "official/excalidraw-paste-table",
    nonce: storeInstallNonce(
      sha256(desktopUuid),
      "mod",
      "official/excalidraw-paste-table",
    ),
    source: "cli",
  });

  // 5. Publicly listed community app -> reports community/<APP_UUID> on successful launch
  await call([
    "app",
    `example/listed-app@${listedAppRev}`,
    "--yes",
    "--foreground",
  ]);
  await t.waitFor(() => assert.equal(posts().length, 3), { timeout: 5000 });
  assert.deepEqual(posts()[2].jsonBody, {
    kind: "app",
    item: `community/${APP_UUID}`,
    nonce: storeInstallNonce(
      sha256(desktopUuid),
      "app",
      `community/${APP_UUID}`,
    ),
    source: "cli",
  });

  // 5b. source_ready community app (no launch command) does NOT count as a successful launch
  const sourceReady = await call([
    "app",
    `example/source-only-app@${sourceOnlyAppRev}`,
    "--yes",
  ]);
  assert.equal(sourceReady.state, "source_ready");
  assert.equal(posts().length, 3);

  // 6. Unlisted/private app -> succeeds, NEVER sends private repo name or POST
  const reqCountBeforePrivate = mock.requests.length;
  await call([
    "app",
    `example/private-app@${privateAppRev}`,
    "--yes",
    "--foreground",
  ]);
  await t.waitFor(
    () =>
      assert.ok(
        mock.requests
          .slice(reqCountBeforePrivate)
          .some((r) => r.path === "/dispatch/_agent-native/community-apps"),
      ),
    { timeout: 5000 },
  );
  assert.equal(posts().length, 3);
  for (const r of mock.requests.slice(reqCountBeforePrivate)) {
    assert.equal(r.rawUrl.includes("private-app"), false);
    assert.equal(r.rawBody.includes("private-app"), false);
  }

  // 7. Publicly listed community mod -> reports community/<MOD_UUID>
  const commModUrl = `https://github.com/example/comm-mods/tree/${commModsRev}/mods/cool-mod`;
  await call(["add", commModUrl]);
  await t.waitFor(() => assert.equal(posts().length, 4), { timeout: 5000 });
  assert.deepEqual(posts()[3].jsonBody, {
    kind: "mod",
    item: `community/${MOD_UUID}`,
    nonce: storeInstallNonce(
      sha256(desktopUuid),
      "mod",
      `community/${MOD_UUID}`,
    ),
    source: "cli",
  });

  // 8. Local folder mod -> succeeds, ZERO requests to mock server
  const reqCountBeforeLocal = mock.requests.length;
  await call(["add", localModDir]);
  assert.equal(mock.requests.length, reqCountBeforeLocal);

  // 9. One-command `<app> <mod>` in separate --dir -> reports BOTH official app + mod
  const dir2 = join(home, "apps-2");
  await call(["excalidraw", "excalidraw-paste-table", "--dir", dir2, "--plan"]);
  assert.equal(posts().length, 4);
  await call([
    "excalidraw",
    "excalidraw-paste-table",
    "--dir",
    dir2,
    "--yes",
    "--foreground",
  ]);
  await t.waitFor(() => assert.equal(posts().length, 6), { timeout: 5000 });
  const batchItems = posts()
    .slice(4, 6)
    .map((p) => `${p.jsonBody.kind}:${p.jsonBody.item}`)
    .sort();
  assert.deepEqual(batchItems, [
    "app:official/excalidraw",
    "mod:official/excalidraw-paste-table",
  ]);

  // 10. DNT opt-out in real CLI subprocess -> ZERO posts
  const dir3 = join(home, "apps-3");
  await call(["install", "excalidraw", "--dir", dir3, "--no-setup"], 0, {
    DO_NOT_TRACK: "1",
  });
  assert.equal(posts().length, 6);

  // 11. Optional `info` count: off by default -> omitted; enabled -> shown for official + community; never for local
  const infoOff = await call(["info", "excalidraw-paste-table"]);
  assert.equal("installs" in infoOff.mod, false);
  const commInfoOff = await call(["info", commModUrl]);
  assert.equal("installs" in commInfoOff.mod, false);

  publicCountsEnabled = true;
  const infoOn = await call(["info", "excalidraw-paste-table"]);
  assert.equal(infoOn.mod.installs, 77);
  const commInfoOn = await call(["info", commModUrl]);
  assert.equal(commInfoOn.mod.installs, 19);

  const reqBeforeLocalInfo = mock.requests.length;
  const localInfo = await call(["info", localModDir]);
  assert.equal("installs" in localInfo.mod, false);
  assert.equal(mock.requests.length, reqBeforeLocalInfo);
});

test("CLI install adds zero wait even when the store-installs server hangs", async (t) => {
  const home = makeTempHome(t);
  const mirrors = join(home, "mirrors");
  const excalidrawWork = join(home, "work-excalidraw");
  const excalidrawBase = initGitRepo(excalidrawWork, {
    "README.md": "excalidraw\n",
  });
  mkdirSync(join(mirrors, "excalidraw"), { recursive: true });
  git(
    home,
    "clone",
    "-q",
    "--bare",
    excalidrawWork,
    join(mirrors, "excalidraw", "excalidraw.git"),
  );

  const catalogServer = await startMockServer(t, (req, res) => {
    if (req.path === "/mods/index.json") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          schemaVersion: 1,
          repository: "BuilderIO/agent-native",
          apps: [
            {
              id: "excalidraw",
              name: "Excalidraw",
              repo: "excalidraw/excalidraw",
              base: excalidrawBase,
            },
          ],
          mods: [],
        }),
      );
      return;
    }
    res.writeHead(404);
    res.end();
  });

  // Deliberately stalled server that never replies (and closes sockets on cleanup).
  const openSockets = new Set();
  let receivedPost = false;
  const stalled = createServer((req, _res) => {
    if (req.method === "POST") receivedPost = true;
    // Intentionally never call res.end() to simulate a hung endpoint.
  });
  stalled.on("connection", (socket) => {
    openSockets.add(socket);
    socket.on("close", () => openSockets.delete(socket));
  });
  await new Promise((r) => stalled.listen(0, "127.0.0.1", r));
  t.after(async () => {
    for (const s of openSockets) s.destroy();
    await new Promise((r) => stalled.close(r));
  });
  const stalledAddr = stalled.address();
  assert.ok(stalledAddr && typeof stalledAddr === "object");

  const env = cleanEnv({
    HOME: home,
    USERPROFILE: home,
    T3CODE_HOME: join(home, "no-desktop"),
    AGENT_NATIVE_STORE_INSTALLS_ENDPOINT: `http://127.0.0.1:${stalledAddr.port}/dispatch/_agent-native/store-installs`,
    NODE_OPTIONS: buildPreloadImport(home, catalogServer.origin),
    GIT_ALLOW_PROTOCOL: "file",
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_COUNT: "1",
    GIT_CONFIG_KEY_0: `url.file://${mirrors}/excalidraw/.insteadOf`,
    GIT_CONFIG_VALUE_0: "https://github.com/excalidraw/",
  });

  const started = Date.now();
  const res = await new Promise((resolveRun, rejectRun) => {
    const child = spawn(
      process.execPath,
      [cli, "install", "excalidraw", "--no-setup", "--json"],
      { cwd: home, env, stdio: ["ignore", "pipe", "pipe"] },
    );
    const err = [];
    child.stderr.on("data", (c) => err.push(c));
    child.on("error", rejectRun);
    child.on("close", (status) =>
      resolveRun({ status, stderr: Buffer.concat(err).toString("utf8") }),
    );
  });
  const elapsedMs = Date.now() - started;
  assert.equal(res.status, 0, res.stderr);
  // Must not block on the 4000ms background worker timeout!
  assert.ok(
    elapsedMs < 3000,
    `CLI install waited ${elapsedMs}ms on stalled metrics server`,
  );
  await t.waitFor(() => assert.ok(receivedPost), { timeout: 3000 });
});
