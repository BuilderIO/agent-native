import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  chmodSync,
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
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import {
  COMMUNITY_APPS_REPORT_URL,
  COMMUNITY_APPS_URL,
  DEVICE_POLL_URL,
  DEVICE_START_URL,
  DISPATCH_BASE_URL,
  publishApp,
  reportApp,
  withdrawApp,
} from "../src/communityApps.ts";

const SHA_HEAD = "a".repeat(40);
const SHA_OLD = "b".repeat(40);
const SHA_FORK = "c".repeat(40);
const SECRET_TOKEN = "an_test_secret_token_9f8e7d6c5b4a";
const SECRET_DEVICE_CODE = "dev_secret_code_112233445566";

function makePng(extra = 0) {
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]),
    Buffer.from("IHDR"),
    Buffer.alloc(17 + extra),
    Buffer.from("0000000049454e44ae426082", "hex"),
  ]);
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function setupTemp(t) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "an-community-app-")));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const authFile = join(dir, "auth.json");
  return { dir, authFile };
}

function writeAuth(authFile, token = SECRET_TOKEN) {
  writeFileSync(
    authFile,
    JSON.stringify({
      version: 1,
      origin: DISPATCH_BASE_URL,
      token,
      updatedAt: "2026-12-27T00:00:00.000Z",
    }),
    { mode: 0o600 },
  );
}

function createFakeServer({
  repo = {
    full_name: "Acme/Sketch",
    name: "Sketch",
    description: "Fast vector scratchpad for diagrams",
    private: false,
    visibility: "public",
    disabled: false,
    default_branch: "main",
    stargazers_count: 128,
  },
  repoStatus = 200,
  commits = { main: SHA_HEAD },
  compare = {
    [SHA_OLD]: { status: "behind", merge_base_commit: { sha: SHA_OLD } },
    [SHA_FORK]: { status: "diverged", merge_base_commit: { sha: SHA_OLD } },
  },
  remoteFiles = {},
  listedApps = [
    {
      id: "app-listed-1",
      repo: "Acme/Sketch",
      revision: SHA_HEAD,
      name: "Sketch",
    },
  ],
  deviceStart = {
    device_code: SECRET_DEVICE_CODE,
    user_code: "ABCD-EFGH",
    verification_uri: DISPATCH_BASE_URL + "/mcp/connect",
    verification_uri_complete:
      DISPATCH_BASE_URL + "/mcp/connect?user_code=ABCD-EFGH",
    interval: 1,
    expires_in: 120,
  },
  devicePolls = [
    { status: "pending" },
    { status: "approved", token: SECRET_TOKEN },
  ],
  onSubmit,
  onWithdraw,
  onReport,
} = {}) {
  const calls = [];
  let pollIndex = 0;

  const fetchImpl = async (input, init = {}) => {
    const url = String(input);
    const method = (init.method ?? "GET").toUpperCase();
    const headers = Object.fromEntries(
      Object.entries(init.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v]),
    );
    const body =
      typeof init.body === "string" ? JSON.parse(init.body) : undefined;
    calls.push({ url, method, headers, body, redirect: init.redirect });

    if (url.startsWith("https://api.github.com/")) {
      assert.equal(
        headers.authorization,
        undefined,
        "Never send Authorization to GitHub public verification API",
      );
      assert.equal(init.redirect, "manual");
      const parsed = new URL(url);
      const path = parsed.pathname;

      if (/^\/repos\/[^/]+\/[^/]+$/.test(path)) {
        if (repoStatus !== 200)
          return new Response(null, { status: repoStatus });
        return jsonResponse(repo, 200);
      }
      const commitMatch = /^\/repos\/[^/]+\/[^/]+\/commits\/(.+)$/.exec(path);
      if (commitMatch) {
        const ref = decodeURIComponent(commitMatch[1]);
        const sha = commits[ref];
        return sha ? jsonResponse({ sha }, 200) : jsonResponse({}, 404);
      }
      const compareMatch =
        /^\/repos\/[^/]+\/[^/]+\/compare\/.+?\.\.\.([0-9a-f]{40})$/.exec(path);
      if (compareMatch) {
        const result = compare[compareMatch[1]];
        return Object.hasOwn(compare, compareMatch[1])
          ? jsonResponse(result, 200)
          : jsonResponse({}, 404);
      }
      const contentMatch = /^\/repos\/[^/]+\/[^/]+\/contents\/(.+)$/.exec(path);
      if (contentMatch) {
        const filePath = decodeURIComponent(contentMatch[1]);
        const ref = parsed.searchParams.get("ref");
        const entry =
          remoteFiles[`${ref}:${filePath}`] ?? remoteFiles[filePath];
        if (entry === undefined)
          return jsonResponse({ message: "Not Found" }, 404);
        const buf = Buffer.isBuffer(entry) ? entry : Buffer.from(entry, "utf8");
        return jsonResponse({
          type: "file",
          encoding: "base64",
          size: buf.length,
          content: buf.toString("base64"),
        });
      }
      return jsonResponse({ message: "Unhandled GitHub path: " + path }, 404);
    }

    assert.equal(
      init.redirect,
      "error",
      "All Dispatch requests must forbid redirects",
    );

    if (url === DEVICE_START_URL && method === "POST") {
      return jsonResponse(deviceStart, 200);
    }
    if (url === DEVICE_POLL_URL && method === "POST") {
      assert.equal(body?.device_code, deviceStart.device_code);
      const next = devicePolls[
        Math.min(pollIndex++, devicePolls.length - 1)
      ] ?? {
        status: "pending",
      };
      return jsonResponse(next, 200);
    }
    if (url === COMMUNITY_APPS_URL && method === "GET") {
      return jsonResponse({ apps: listedApps }, 200);
    }
    if (url === COMMUNITY_APPS_URL && method === "POST") {
      if (onSubmit) return onSubmit({ headers, body });
      if (headers.authorization !== "Bearer " + SECRET_TOKEN) {
        return jsonResponse({ error: "unauthorized", message: "Sign in" }, 401);
      }
      assert.equal(headers["x-agent-native-csrf"], "1");
      return jsonResponse({ id: "app-new-1", status: "approved" }, 200);
    }
    if (url.startsWith(COMMUNITY_APPS_URL + "?id=") && method === "DELETE") {
      const id = new URL(url).searchParams.get("id");
      if (onWithdraw) return onWithdraw({ headers, id });
      if (headers.authorization !== "Bearer " + SECRET_TOKEN) {
        return jsonResponse({ error: "unauthorized", message: "Sign in" }, 401);
      }
      assert.equal(headers["x-agent-native-csrf"], "1");
      return jsonResponse({ id, status: "withdrawn" }, 200);
    }
    if (url === COMMUNITY_APPS_REPORT_URL && method === "POST") {
      assert.equal(
        headers.authorization,
        undefined,
        "Public report endpoint must never receive Authorization",
      );
      assert.equal(headers["x-agent-native-csrf"], "1");
      if (onReport) return onReport({ headers, body });
      return jsonResponse({ reported: true }, 200);
    }
    return jsonResponse({ error: "not-found" }, 404);
  };

  return { fetchImpl, calls };
}

function makeLocalGitRepo(
  dir,
  remoteUrl = "https://github.com/Acme/Sketch.git",
) {
  const repoDir = join(dir, "local-repo");
  mkdirSync(repoDir, { recursive: true });
  const git = (...args) =>
    execFileSync("git", args, {
      cwd: repoDir,
      encoding: "utf8",
      env: {
        ...process.env,
        GIT_CONFIG_NOSYSTEM: "1",
        GIT_AUTHOR_NAME: "Fixture",
        GIT_AUTHOR_EMAIL: "test@example.invalid",
        GIT_COMMITTER_NAME: "Fixture",
        GIT_COMMITTER_EMAIL: "test@example.invalid",
      },
    }).trim();
  git("init", "-q", "-b", "main");
  writeFileSync(join(repoDir, "README.md"), "# Sketch\n");
  git("add", "README.md");
  git("commit", "-qm", "initial");
  if (remoteUrl) git("remote", "add", "origin", remoteUrl);
  return { repoDir, git };
}

test("publishes any public GitHub URL without agent-native.json after preview and --yes --digest", async (t) => {
  const { dir, authFile } = setupTemp(t);
  writeAuth(authFile);
  const server = createFakeServer();
  const stderrChunks = [];
  const deps = {
    fetchImpl: server.fetchImpl,
    authFile,
    interactive: false,
    stderr: (chunk) => stderrChunks.push(chunk),
    env: {},
  };

  const preview = await publishApp(
    ["https://github.com/acme/sketch"],
    dir,
    deps,
  );
  assert.equal(preview.state, "planned");
  assert.equal(preview.repo, "Acme/Sketch");
  assert.equal(preview.revision, SHA_HEAD);
  assert.equal(preview.listing.name, "Sketch");
  assert.equal(
    preview.listing.description,
    "Fast vector scratchpad for diagrams",
  );
  assert.equal(preview.listing.hasIcon, false);
  assert.equal(preview.listing.hasRecipe, false);
  assert.equal(preview.listing.tileCount, 0);
  assert.match(preview.brief, new RegExp(SHA_HEAD));
  assert.equal(
    server.calls.some(
      (c) => c.url === COMMUNITY_APPS_URL && c.method === "POST",
    ),
    false,
    "Preview must not POST to Dispatch",
  );

  await assert.rejects(
    publishApp(["https://github.com/acme/sketch", "--yes"], dir, deps),
    /Preview first/,
  );
  await assert.rejects(
    publishApp(
      ["https://github.com/acme/sketch", "--yes", "--digest", "0".repeat(64)],
      dir,
      deps,
    ),
    (err) => err.code === 3 && /changed since your preview/.test(err.message),
  );

  const published = await publishApp(
    [
      "https://github.com/acme/sketch",
      "--yes",
      "--digest",
      String(preview.digest),
      "--json",
    ],
    dir,
    deps,
  );
  assert.equal(published.state, "ok");
  assert.equal(published.id, "app-new-1");
  assert.equal(published.status, "approved");
  assert.doesNotMatch(JSON.stringify(published), new RegExp(SECRET_TOKEN));
  assert.doesNotMatch(stderrChunks.join(""), new RegExp(SECRET_TOKEN));

  const postCall = server.calls.find(
    (c) => c.url === COMMUNITY_APPS_URL && c.method === "POST",
  );
  assert.ok(postCall);
  assert.deepEqual(postCall.body, {
    repo: "Acme/Sketch",
    revision: SHA_HEAD,
    name: "Sketch",
    description: "Fast vector scratchpad for diagrams",
  });
  assert.equal(postCall.headers.authorization, "Bearer " + SECRET_TOKEN);
  assert.equal(postCall.headers["x-agent-native-csrf"], "1");
});

test("reuses agent-native.json and optional assets from pinned GitHub revision", async (t) => {
  const { dir, authFile } = setupTemp(t);
  writeAuth(authFile);
  const iconBytes = makePng(10);
  const tile1Bytes = makePng(20);
  const tile2Bytes = makePng(30);
  const recipeText = "name: sketch\nentry: index.html\n";
  const server = createFakeServer({
    remoteFiles: {
      [`${SHA_HEAD}:agent-native.json`]: JSON.stringify({
        version: 1,
        name: "Sketch Studio",
        description: "Draw diagrams with keyboard shortcuts.",
        icon: "assets/icon.png",
        tiles: ["assets/tile-1.png", "assets/tile-2.png"],
        recipe: "app.yaml",
      }),
      [`${SHA_HEAD}:assets/icon.png`]: iconBytes,
      [`${SHA_HEAD}:assets/tile-1.png`]: tile1Bytes,
      [`${SHA_HEAD}:assets/tile-2.png`]: tile2Bytes,
      [`${SHA_HEAD}:app.yaml`]: recipeText,
    },
  });
  const deps = {
    fetchImpl: server.fetchImpl,
    authFile,
    interactive: false,
    env: {},
  };

  const preview = await publishApp(
    ["acme/sketch", "--dry-run", "--json"],
    dir,
    deps,
  );
  assert.equal(preview.state, "planned");
  assert.equal(preview.listing.name, "Sketch Studio");
  assert.equal(preview.listing.hasIcon, true);
  assert.equal(preview.listing.hasRecipe, true);
  assert.equal(preview.listing.tileCount, 2);

  await publishApp(
    ["acme/sketch", "--yes", "--digest", String(preview.digest), "--json"],
    dir,
    deps,
  );
  const postCall = server.calls.find(
    (c) => c.url === COMMUNITY_APPS_URL && c.method === "POST",
  );
  assert.equal(postCall.body.name, "Sketch Studio");
  assert.equal(postCall.body.recipe, recipeText);
  assert.equal(
    postCall.body.icon,
    "data:image/png;base64," + iconBytes.toString("base64"),
  );
  assert.deepEqual(postCall.body.tiles, [
    "data:image/png;base64," + tile1Bytes.toString("base64"),
    "data:image/png;base64," + tile2Bytes.toString("base64"),
  ]);
});

test("publishes from local checkout, warns on dirty/unpushed state, and rejects symlinks and private text", async (t) => {
  const { dir, authFile } = setupTemp(t);
  writeAuth(authFile);
  const { repoDir } = makeLocalGitRepo(dir);
  writeFileSync(join(repoDir, "icon.png"), makePng(5));
  writeFileSync(join(repoDir, "tile-1.png"), makePng(6));
  writeFileSync(join(repoDir, "tile-2.png"), makePng(7));
  writeFileSync(join(repoDir, "app.yaml"), "name: sketch\n");

  const server = createFakeServer();
  const deps = {
    fetchImpl: server.fetchImpl,
    authFile,
    interactive: false,
    env: {},
  };

  const preview = await publishApp(["--dry-run"], repoDir, deps);
  assert.equal(preview.state, "planned");
  assert.equal(preview.repo, "Acme/Sketch");
  assert.equal(preview.listing.hasIcon, true);
  assert.equal(preview.listing.tileCount, 2);
  assert.equal(preview.listing.hasRecipe, true);
  assert.ok(
    preview.warnings.some((w) => /uncommitted changes/.test(w)),
    "Should warn on dirty working tree",
  );
  assert.ok(
    preview.warnings.some((w) => /Local HEAD/.test(w)),
    "Should warn when local HEAD differs from pinned GitHub revision",
  );

  // Privacy check rejects credentials or home paths.
  await assert.rejects(
    publishApp(
      ["--description", "Reads /Users/alice/secrets", "--dry-run"],
      repoDir,
      deps,
    ),
    /private paths or credentials/,
  );

  // Symlink assets are refused.
  const outside = join(dir, "outside.png");
  writeFileSync(outside, makePng(2));
  const linked = join(dir, "linked.png");
  symlinkSync(outside, linked);
  await assert.rejects(
    publishApp(["--icon", linked, "--dry-run"], repoDir, deps),
    /regular file/,
  );

  // Path traversal in agent-native.json is refused.
  writeFileSync(
    join(repoDir, "agent-native.json"),
    JSON.stringify({ version: 1, icon: "../outside.png" }),
  );
  await assert.rejects(
    publishApp(["--dry-run"], repoDir, deps),
    /plain relative path/,
  );
});

test("verifies default-branch revision and rejects non-default, moved, or private repos", async (t) => {
  const { dir, authFile } = setupTemp(t);
  writeAuth(authFile);

  const okOlder = await publishApp(
    ["acme/sketch", "--revision", SHA_OLD, "--dry-run", "--json"],
    dir,
    {
      fetchImpl: createFakeServer().fetchImpl,
      authFile,
      interactive: false,
      env: {},
    },
  );
  assert.equal(okOlder.revision, SHA_OLD);
  assert.ok(okOlder.warnings.some((w) => /behind main HEAD/.test(w)));

  await assert.rejects(
    publishApp(["acme/sketch", "--revision", SHA_FORK, "--dry-run"], dir, {
      fetchImpl: createFakeServer().fetchImpl,
      authFile,
      interactive: false,
      env: {},
    }),
    /not on the default branch/,
  );

  await assert.rejects(
    publishApp(["acme/sketch", "--dry-run"], dir, {
      fetchImpl: createFakeServer({ repoStatus: 301 }).fetchImpl,
      authFile,
      interactive: false,
      env: {},
    }),
    /renamed or moved/,
  );

  await assert.rejects(
    publishApp(["acme/sketch", "--dry-run"], dir, {
      fetchImpl: createFakeServer({
        repo: {
          full_name: "Acme/Sketch",
          name: "Sketch",
          description: "",
          private: true,
          visibility: "private",
          default_branch: "main",
          stargazers_count: 0,
        },
      }).fetchImpl,
      authFile,
      interactive: false,
      env: {},
    }),
    /Only public repositories/,
  );

  // Non-default branch tree URL is rejected when its commit is not on default branch.
  await assert.rejects(
    publishApp(
      ["https://github.com/acme/sketch/tree/feature", "--dry-run"],
      dir,
      {
        fetchImpl: createFakeServer({
          commits: { main: SHA_HEAD, feature: SHA_FORK },
        }).fetchImpl,
        authFile,
        interactive: false,
        env: {},
      },
    ),
    /not on the default branch/,
  );

  // Non-interactive publish without saved login fails cleanly without opening a browser.
  const noAuth = join(dir, "missing-auth.json");
  const planNoAuth = await publishApp(
    ["acme/sketch", "--dry-run", "--json"],
    dir,
    {
      fetchImpl: createFakeServer().fetchImpl,
      authFile: noAuth,
      interactive: false,
      env: {},
    },
  );
  await assert.rejects(
    publishApp(
      ["acme/sketch", "--yes", "--digest", String(planNoAuth.digest), "--json"],
      dir,
      {
        fetchImpl: createFakeServer().fetchImpl,
        authFile: noAuth,
        interactive: false,
        env: {},
      },
    ),
    /Sign in to Agent-Native first/,
  );

  // Truncated PNG and single --tile are rejected.
  const badPng = join(dir, "truncated.png");
  writeFileSync(
    badPng,
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  );
  await assert.rejects(
    publishApp(["acme/sketch", "--icon", badPng, "--dry-run"], dir, {
      fetchImpl: createFakeServer().fetchImpl,
      authFile,
      interactive: false,
      env: {},
    }),
    /valid complete PNG/,
  );
  const goodPng = join(dir, "good.png");
  writeFileSync(goodPng, makePng(4));
  await assert.rejects(
    publishApp(["acme/sketch", "--tile", goodPng, "--dry-run"], dir, {
      fetchImpl: createFakeServer().fetchImpl,
      authFile,
      interactive: false,
      env: {},
    }),
    /exactly twice/,
  );
});

test("device-code browser login stores 0600 token, never prints secrets, and rejects off-origin URLs", async (t) => {
  const { dir, authFile } = setupTemp(t);
  const opened = [];
  const stderr = [];
  let clock = 1_700_000_000_000;
  const server = createFakeServer();

  const loginResult = await publishApp(["login", "--json"], dir, {
    fetchImpl: server.fetchImpl,
    authFile,
    openUrl: (u) => opened.push(u),
    sleep: async (ms) => {
      clock += ms;
    },
    now: () => clock,
    stderr: (chunk) => stderr.push(chunk),
    env: {},
  });

  assert.equal(loginResult.state, "ok");
  assert.equal(loginResult.signedIn, true);
  assert.deepEqual(opened, [
    DISPATCH_BASE_URL + "/mcp/connect?user_code=ABCD-EFGH",
  ]);
  const outputText = JSON.stringify(loginResult) + stderr.join("");
  assert.doesNotMatch(outputText, new RegExp(SECRET_TOKEN));
  assert.doesNotMatch(outputText, new RegExp(SECRET_DEVICE_CODE));
  assert.match(stderr.join(""), /ABCD-EFGH/);

  assert.ok(existsSync(authFile));
  if (process.platform !== "win32") {
    assert.equal(statSync(authFile).mode & 0o777, 0o600);
  }

  // Logout removes stored token.
  const logoutResult = await publishApp(["logout", "--json"], dir, {
    authFile,
    env: {},
  });
  assert.equal(logoutResult.removed, true);
  assert.equal(existsSync(authFile), false);

  // Off-origin verification URL is refused before opening any browser.
  const evilOpened = [];
  await assert.rejects(
    publishApp(["login"], dir, {
      fetchImpl: createFakeServer({
        deviceStart: {
          device_code: SECRET_DEVICE_CODE,
          user_code: "ABCD-EFGH",
          verification_uri_complete:
            "https://evil.example/dispatch/mcp/connect?user_code=ABCD-EFGH",
          interval: 1,
          expires_in: 120,
        },
      }).fetchImpl,
      authFile,
      openUrl: (u) => evilOpened.push(u),
      stderr: () => undefined,
      env: {},
    }),
    /unexpected Agent-Native origin/,
  );
  assert.deepEqual(evilOpened, []);
});

test("interactive publish re-authenticates once when a stored token is expired", async (t) => {
  const { dir, authFile } = setupTemp(t);
  const expiredToken = "an_expired_token_0000000000";
  writeAuth(authFile, expiredToken);
  chmodSync(authFile, 0o600);

  let clock = 1_700_000_000_000;
  const stderr = [];
  const server = createFakeServer();

  const published = await publishApp(["acme/sketch"], dir, {
    fetchImpl: server.fetchImpl,
    authFile,
    interactive: true,
    confirm: async () => true,
    openUrl: () => undefined,
    sleep: async (ms) => {
      clock += ms;
    },
    now: () => clock,
    stderr: (chunk) => stderr.push(chunk),
    env: {},
  });

  assert.equal(published.state, "ok");
  assert.equal(published.id, "app-new-1");
  const saved = JSON.parse(readFileSync(authFile, "utf8"));
  assert.equal(saved.token, SECRET_TOKEN);
  const combined = JSON.stringify(published) + stderr.join("");
  assert.doesNotMatch(combined, new RegExp(SECRET_TOKEN));
  assert.doesNotMatch(combined, new RegExp(expiredToken));
});

test("withdrawApp previews first and sends authenticated DELETE with CSRF", async (t) => {
  const { dir, authFile } = setupTemp(t);
  writeAuth(authFile);
  const server = createFakeServer();
  const deps = {
    fetchImpl: server.fetchImpl,
    authFile,
    interactive: false,
    env: {},
  };

  const preview = await withdrawApp(["app-listed-1", "--dry-run"], dir, deps);
  assert.equal(preview.state, "planned");
  assert.equal(preview.id, "app-listed-1");
  assert.equal(
    server.calls.some((c) => c.method === "DELETE"),
    false,
  );

  await assert.rejects(
    withdrawApp(["app-listed-1", "--yes"], dir, deps),
    /Preview first/,
  );

  const result = await withdrawApp(
    [
      "--id",
      "app-listed-1",
      "--yes",
      "--digest",
      String(preview.digest),
      "--json",
    ],
    dir,
    deps,
  );
  assert.equal(result.state, "ok");
  assert.equal(result.id, "app-listed-1");
  assert.equal(result.status, "withdrawn");
  const delCall = server.calls.find((c) => c.method === "DELETE");
  assert.ok(delCall);
  assert.equal(delCall.url, COMMUNITY_APPS_URL + "?id=app-listed-1");
  assert.equal(delCall.headers.authorization, "Bearer " + SECRET_TOKEN);
  assert.equal(delCall.headers["x-agent-native-csrf"], "1");
});

test("reportApp resolves catalog entry and posts public report without Authorization", async (t) => {
  const { dir, authFile } = setupTemp(t);
  writeAuth(authFile);
  const server = createFakeServer();
  const deps = {
    fetchImpl: server.fetchImpl,
    authFile,
    interactive: false,
    env: {},
  };

  const preview = await reportApp(
    ["https://github.com/acme/sketch", "--reason", "Broken launch command"],
    dir,
    deps,
  );
  assert.equal(preview.state, "planned");
  assert.equal(preview.id, "app-listed-1");
  assert.equal(preview.revision, SHA_HEAD);
  assert.equal(
    server.calls.some((c) => c.url === COMMUNITY_APPS_REPORT_URL),
    false,
  );

  await assert.rejects(
    reportApp(
      ["acme/sketch", "--reason", "Leak /Users/bob/key.pem", "--dry-run"],
      dir,
      deps,
    ),
    /private paths or credentials/,
  );

  const sent = await reportApp(
    [
      "https://github.com/acme/sketch",
      "--reason",
      "Broken launch command",
      "--yes",
      "--digest",
      String(preview.digest),
      "--json",
    ],
    dir,
    deps,
  );
  assert.equal(sent.state, "ok");
  assert.equal(sent.reported, true);
  const reportCall = server.calls.find(
    (c) => c.url === COMMUNITY_APPS_REPORT_URL && c.method === "POST",
  );
  assert.ok(reportCall);
  assert.deepEqual(reportCall.body, {
    id: "app-listed-1",
    revision: SHA_HEAD,
    reason: "Broken launch command",
  });
  assert.equal(reportCall.headers.authorization, undefined);
  assert.equal(reportCall.headers["x-agent-native-csrf"], "1");

  // Direct --id + --revision report works without catalog GET.
  const directServer = createFakeServer();
  const directPlan = await reportApp(
    [
      "--id",
      "app-direct-9",
      "--revision",
      SHA_OLD,
      "--reason",
      "Misleading description",
      "--dry-run",
      "--json",
    ],
    dir,
    {
      fetchImpl: directServer.fetchImpl,
      authFile,
      interactive: false,
      env: {},
    },
  );
  assert.equal(directServer.calls.length, 0);
  const directSent = await reportApp(
    [
      "--id",
      "app-direct-9",
      "--revision",
      SHA_OLD,
      "--reason",
      "Misleading description",
      "--yes",
      "--digest",
      String(directPlan.digest),
      "--json",
    ],
    dir,
    {
      fetchImpl: directServer.fetchImpl,
      authFile,
      interactive: false,
      env: {},
    },
  );
  assert.equal(directSent.state, "ok");
  assert.equal(directServer.calls.length, 1);
  assert.equal(directServer.calls[0].method, "POST");
  assert.equal(directServer.calls[0].url, COMMUNITY_APPS_REPORT_URL);
});
