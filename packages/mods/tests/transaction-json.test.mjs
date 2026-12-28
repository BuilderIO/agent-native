// Cross-version translation conflicts resolve only when the JSON keys do not
// overlap. Overlapping values, deletes against edits, and non-string catalogs
// stay on the manual path. Runs offline against temp repositories.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";

import { bundledCatalog } from "../src/catalog.ts";
import { fetchUrlForBase, mergeJson } from "../src/jsonMerge.ts";
import { project } from "../src/transaction.ts";

const json = (value, indent = 2) => JSON.stringify(value, null, indent) + "\n";
const sha = "a".repeat(40);

describe("mergeJson", () => {
  const base = { greeting: "Hello", thanks: "Thanks", save: "Save" };

  it("merges nonoverlapping edits, keeps private edits and target order", () => {
    const ours = { ...base, greeting: "Hi!", mine: "Private" };
    const theirs = { ...base, thanks: "Thank you", undo: "Undo" };
    assert.equal(
      mergeJson(json(base), json(ours), json(theirs)),
      json({
        greeting: "Hi!",
        thanks: "Thank you",
        save: "Save",
        mine: "Private",
        undo: "Undo",
      }),
    );
  });

  it("accepts identical new values from both sides", () => {
    const ours = { ...base, thanks: "Thank you", extra: "Same" };
    const theirs = { ...base, thanks: "Thank you", extra: "Same" };
    assert.equal(mergeJson(json(base), json(ours), json(theirs)), json(ours));
  });

  it("refuses overlapping value edits and rival additions", () => {
    assert.equal(
      mergeJson(
        json(base),
        json({ ...base, thanks: "Many thanks" }),
        json({ ...base, thanks: "Thank you" }),
      ),
      undefined,
    );
    assert.equal(
      mergeJson(
        json(base),
        json({ ...base, extra: "Ours" }),
        json({ ...base, extra: "Theirs" }),
      ),
      undefined,
    );
  });

  it("honors deletes only against untouched values", () => {
    const { save: _save, ...withoutSave } = base;
    assert.equal(
      mergeJson(json(base), json(base), json(withoutSave)),
      json(withoutSave),
    );
    assert.equal(
      mergeJson(json(base), json(withoutSave), json(base)),
      json(withoutSave),
    );
    assert.equal(
      mergeJson(json(base), json({ ...base, save: "Keep" }), json(withoutSave)),
      undefined,
    );
  });

  it("merges nested catalogs leaf by leaf", () => {
    const nested = { menu: { open: "Open", close: "Close" }, title: "T" };
    const ours = { menu: { open: "Launch", close: "Close" }, title: "T" };
    const theirs = { menu: { open: "Open", close: "Shut" }, title: "T2" };
    assert.equal(
      mergeJson(json(nested), json(ours), json(theirs)),
      json({ menu: { open: "Launch", close: "Shut" }, title: "T2" }),
    );
    assert.equal(
      mergeJson(
        json(nested),
        json({ ...nested, menu: { open: "Launch", close: "Close" } }),
        json({ ...nested, menu: { open: "Start", close: "Close" } }),
      ),
      undefined,
    );
  });

  it("preserves target indent and trailing-newline choice", () => {
    const oursText = JSON.stringify({ ...base, save: "Store" }, null, 4);
    const merged = mergeJson(
      json(base),
      oursText,
      json({ ...base, thanks: "TY" }),
    );
    assert.equal(
      merged,
      JSON.stringify(
        { greeting: "Hello", thanks: "TY", save: "Store" },
        null,
        4,
      ),
    );
  });

  it("refuses non-string leaves, arrays, duplicates and invalid JSON", () => {
    assert.equal(
      mergeJson(json(base), json({ ...base, n: 1 }), json(base)),
      undefined,
    );
    assert.equal(
      mergeJson(json(base), json({ ...base, a: ["x"] }), json(base)),
      undefined,
    );
    assert.equal(mergeJson('["x"]', '["y"]', '["x"]'), undefined);
    assert.equal(mergeJson(json(base), "{nope", json(base)), undefined);
    assert.equal(
      mergeJson(
        json(base),
        '{"greeting":"Hi","greeting":"Again","thanks":"Thanks","save":"Save"}\n',
        json(base),
      ),
      undefined,
    );
  });
});

describe("fetchUrlForBase", () => {
  it("builds the catalog HTTPS URL only for a catalog repo and full SHA", () => {
    const apps = [{ repo: "Owner/Repo" }];
    assert.equal(
      fetchUrlForBase(apps, "owner/repo", sha),
      "https://github.com/Owner/Repo.git",
    );
    assert.equal(fetchUrlForBase(apps, "other/repo", sha), undefined);
    assert.equal(fetchUrlForBase(apps, "Owner/Repo", "main"), undefined);
    assert.equal(
      fetchUrlForBase(apps, "Owner/Repo", sha.slice(0, 12)),
      undefined,
    );
    assert.equal(
      fetchUrlForBase(apps, "https://github.com/Owner/Repo", sha),
      undefined,
    );
  });

  it("finds bundled catalog repositories", () => {
    const repo = bundledCatalog().apps[0].repo;
    assert.equal(
      fetchUrlForBase(bundledCatalog().apps, repo, sha),
      "https://github.com/" + repo + ".git",
    );
  });
});

const git = (cwd, ...args) =>
  execFileSync("git", ["-c", "core.hooksPath=/dev/null", ...args], {
    cwd,
    encoding: "utf8",
  }).trim();

const catalog = {
  greeting: "Hello",
  farewell: "Goodbye",
  thanks: "Thanks",
  welcome: "Welcome",
  save: "Save",
};

function fixture(t, theirs, oursAtHead, { fresh = false } = {}) {
  const repo = mkdtempSync(join(tmpdir(), "an-tx-json-"));
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  git(repo, "init", "-q", "-b", "main");
  git(repo, "config", "user.email", "t@example.invalid");
  git(repo, "config", "user.name", "Fixture");
  git(
    repo,
    "remote",
    "add",
    "origin",
    "https://github.com/example/fixture.git",
  );
  mkdirSync(join(repo, "locales"), { recursive: true });
  const file = join(repo, "locales/en.json");
  writeFileSync(file, json(catalog));
  git(repo, "add", ".");
  git(repo, "commit", "-qm", "base");
  const base = git(repo, "rev-parse", "HEAD");
  writeFileSync(file, json(theirs));
  const patch = execFileSync("git", ["diff", "--full-index"], {
    cwd: repo,
    encoding: "utf8",
  });
  git(repo, "checkout", "-q", "--", ".");
  if (fresh) {
    // A clone that never contained the mod's base commit.
    const empty = mkdtempSync(join(tmpdir(), "an-tx-json-"));
    t.after(() => rmSync(empty, { recursive: true, force: true }));
    git(empty, "init", "-q", "-b", "main");
    git(empty, "config", "user.email", "t@example.invalid");
    git(empty, "config", "user.name", "Fixture");
    git(
      empty,
      "remote",
      "add",
      "origin",
      "https://github.com/example/fixture.git",
    );
    mkdirSync(join(empty, "locales"), { recursive: true });
    writeFileSync(join(empty, "locales/en.json"), json(oursAtHead));
    git(empty, "add", ".");
    git(empty, "commit", "-qm", "newer without base");
    return { repo: empty, base, patch };
  }
  writeFileSync(file, json(oursAtHead));
  git(repo, "add", ".");
  if (git(repo, "status", "--porcelain")) git(repo, "commit", "-qm", "newer");
  return { repo, base, patch };
}

function mod(base, patch) {
  return {
    manifest: {
      schemaVersion: 2,
      kind: "source",
      defaultOn: false,
      version: 1,
      id: "i18n-fix",
      app: "fixture",
      title: "i18n fix",
      description: "d",
      summary: "s",
      author: "Fixture",
      base,
      target: { repo: "example/fixture", subdir: "." },
      metadata: {
        intent: "Better thanks, add undo",
        checks: [{ file: "locales/en.json", includes: "Undo" }],
      },
    },
    patch,
    source: "local:test",
    repo: "example/fixture",
  };
}

describe("project().change with a drifted translation file", () => {
  const theirs = { ...catalog, thanks: "Thank you", undo: "Undo" };

  it("auto-resolves nonoverlapping drift and preserves private edits", (t) => {
    const ours = {
      ...catalog,
      farewell: "Farewell!",
      welcome: "Welcome aboard",
      mine: "Private",
    };
    const { repo, base, patch } = fixture(t, theirs, ours);
    const result = project(repo).change([mod(base, patch)]);
    assert.equal(
      git(repo, "show", result.branch + ":locales/en.json") + "\n",
      json({
        greeting: "Hello",
        farewell: "Farewell!",
        thanks: "Thank you",
        welcome: "Welcome aboard",
        save: "Save",
        mine: "Private",
        undo: "Undo",
      }),
    );
  });

  it("keeps overlapping value edits on the manual path", (t) => {
    const ours = { ...catalog, thanks: "Many thanks" };
    const { repo, base, patch } = fixture(t, theirs, ours);
    assert.throws(
      () => project(repo).change([mod(base, patch)]),
      (error) => error.code === 4,
    );
  });

  it("still applies a clean patch when the target is the mod base", (t) => {
    const { repo, base, patch } = fixture(t, theirs, catalog);
    // Rewind HEAD to the base commit: the plain apply path must succeed.
    git(repo, "reset", "-q", "--hard", base);
    const result = project(repo).change([mod(base, patch)]);
    assert.equal(
      git(repo, "show", result.branch + ":locales/en.json") + "\n",
      json(theirs),
    );
  });

  it("fails back manually when the base is missing and no catalog URL exists", (t) => {
    const ours = {
      ...catalog,
      farewell: "Farewell!",
      welcome: "Welcome aboard",
    };
    const { repo, base, patch } = fixture(t, theirs, ours, { fresh: true });
    assert.equal(
      fetchUrlForBase(bundledCatalog().apps, "example/fixture", base),
      undefined,
    );
    assert.throws(
      () => project(repo).change([mod(base, patch)]),
      (error) => error.code === 4,
    );
  });
});
