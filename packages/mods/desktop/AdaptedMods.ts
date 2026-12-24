// @effect-diagnostics nodeBuiltinImport:off -- Fingerprinted edition files carry the exact local change for removal.

import * as NodeCrypto from "node:crypto";
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";

import { shareAPlace } from "./shareAPlace.ts";
import { sourceModKey, type SourceModPackage } from "./SourceModPackage.ts";
import { patchMismatch, type ReviewedChange } from "./transaction.ts";
// Never substitute model output for a catalog payload in the trust check. A receipt
// belongs to one verified local build, and is only used for status and reversal.
export interface AdaptedMod {
  id: string;
  patch: string;
  draftPatch?: string;
  /** A grouped Undo reverses the whole install without touching existing draft edits. */
  combinedDraftPatch?: string;
  standalone?: string;
  version?: string;
  members?: AdaptedMod[];
}
export async function readAdapted(dir?: string): Promise<AdaptedMod[]> {
  if (!dir) return [];
  const text = await NodeFSP.readFile(
    NodePath.join(dir, "adapted.json"),
    "utf8",
  ).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return "[]";
    throw error;
  });
  return JSON.parse(text);
}
export async function writeAdapted(dir: string, mods: readonly AdaptedMod[]) {
  if (mods.length)
    await NodeFSP.writeFile(
      NodePath.join(dir, "adapted.json"),
      JSON.stringify(mods),
      {
        flag: "wx",
      },
    );
}
export async function carryAdapted(
  saved: readonly AdaptedMod[],
  repo: Index,
  tree: string,
  previous?: string,
): Promise<AdaptedMod[]> {
  if (!saved.length) return [];
  const kept: AdaptedMod[] = [];
  for (const mod of saved) {
    try {
      const removed = await applyTo(repo, tree, mod.patch, true).catch(
        patchMismatch,
      );
      if (removed) {
        if ((await applyTo(repo, removed, mod.patch)) === tree) kept.push(mod);
      } else if (previous) {
        const absent = await applyTo(repo, previous, mod.patch, true);
        const without = await mergeIndependent(repo, previous, tree, absent);
        if (without)
          kept.push({
            ...mod,
            patch: await repo.patch(without, tree),
            standalone: mod.standalone ?? mod.patch,
          });
      }
      // coercion-ok: Drop stale receipts so removing an overlapping edit never reverts user work.
    } catch {
      continue;
    }
  }
  return kept;
}
export function adaptedChange(
  saved: readonly AdaptedMod[],
  change: ReviewedChange,
  addition?: AdaptedMod,
) {
  const mods = saved.filter(
    (m) => !change.patches.some((item) => item.id === m.id),
  );
  if (addition) mods.push(...(addition.members ?? [addition]));
  const patches = change.patches.map((item) => {
    const receipt = saved.find((m) => m.id === item.id);
    if (receipt && change.operation === "update")
      throw new Error("This custom version needs a new adaptation.");
    const local = change.operation === "install" ? addition : receipt;
    return local ? { ...item, patch: local.patch } : item;
  });
  return { mods, change: { ...change, patches } };
}

type Index = {
  indexed(args: string[], input?: string): Promise<string>;
  tree(): Promise<string>;
  patch(from: string, to: string): Promise<string>;
};

async function applyTo(
  repo: Index,
  tree: string,
  patch: string,
  reverse = false,
  merge = false,
) {
  await repo.indexed(["read-tree", tree]);
  await repo.indexed(
    [
      "apply",
      "--cached",
      "--whitespace=nowarn",
      ...(merge ? ["--3way"] : []),
      ...(reverse ? ["--reverse"] : []),
      "-",
    ],
    patch,
  );
  return repo.tree();
}

// A packaged diff can have abbreviated or missing blob IDs. Materialize its
// preimage in our private index before asking Git for a three-way merge.
export async function mergeChange(
  repo: Index,
  base: string,
  current: string,
  target: string,
) {
  if (base === current) return target;
  if (base === target || target === current) return current;
  const delta = await repo.patch(base, target);
  try {
    return await applyTo(repo, current, delta, false, true);
  } catch (error) {
    patchMismatch(error);
    // Git groups even adjacent single-line replacements. Accept a zero-context
    // retry only if both sides retain exactly the same edits at the same offsets.
    const edits = async (from: string, to: string) =>
      (
        await repo.indexed([
          "diff",
          "--no-renames",
          "--no-ext-diff",
          "--no-textconv",
          "-U0",
          from,
          to,
        ])
      )
        .replace(/^index .*\n/gm, "")
        .replace(/^(@@ .*? @@).*$/gm, "$1");
    const incoming = await edits(base, target);
    await repo.indexed(["read-tree", current]);
    await repo.indexed(
      ["apply", "--cached", "--unidiff-zero", "--whitespace=nowarn", "-"],
      incoming,
    );
    const merged = await repo.tree();
    if (
      (await edits(current, merged)) !== incoming ||
      (await edits(target, merged)) !== (await edits(base, current))
    )
      throw error;
    return merged;
  }
}

// Removing the incoming change must recover the exact edits that preceded it.
export async function mergeIndependent(
  repo: Index,
  base: string,
  current: string,
  target: string,
) {
  const merged = await mergeChange(repo, base, current, target).catch(
    patchMismatch,
  );
  if (
    merged &&
    merged !== current &&
    (await mergeChange(repo, target, merged, base).catch(patchMismatch)) ===
      current
  )
    return merged;
}

async function onBase(
  repo: Index,
  base: string,
  current: string,
  patch: string,
) {
  const direct = await applyTo(repo, current, patch).catch(patchMismatch);
  if (direct) return direct;
  return mergeChange(repo, base, current, await applyTo(repo, base, patch));
}

/** Every line a patch adds and removes, per file, wherever it sits. */
function editsIn(patch: string) {
  const edits: string[] = [];
  let file = "";
  let inHunk = false;
  for (const line of patch.split("\n")) {
    if (line.startsWith("diff --git ")) {
      file = line;
      inHunk = false;
      edits.push(file);
    } else if (line.startsWith("@@ ")) inHunk = true;
    else if (inHunk ? /^[+-]/.test(line) : /^(?:new|old|deleted) /.test(line))
      edits.push(`${file}\n${line}`);
    else if (!inHunk && /^(?:Binary |GIT binary |literal |delta )/.test(line))
      edits.push(`${file}\n${line}`);
  }
  return edits.toSorted().join("\0");
}

/** The lines a patch adds or removes on balance, per file. One that only moves isn't among them. */
function linesIn(patch: string) {
  const balance = new Map<string, number>();
  for (const edit of editsIn(patch).split("\0")) {
    const [, file, sign, text] = /^(.*)\n([+-])(.*)$/s.exec(edit) ?? [];
    if (file === undefined) continue;
    const line = `${file}\n${text}`;
    balance.set(line, (balance.get(line) ?? 0) + (sign === "+" ? 1 : -1));
  }
  return JSON.stringify(
    [...balance]
      .filter(([, count]) => count)
      .toSorted(([a], [b]) => (a < b ? -1 : 1)),
  );
}

/** A mod's published patch. */
const sourceOf = (mod: AdaptedMod) => mod.standalone ?? mod.patch;

/** Whether a receipt still holds all of the mod's own edits, so removing it leaves nothing. */
const isWhole = (mod: AdaptedMod, receipt = mod.patch) =>
  !mod.draftPatch && editsIn(receipt) === editsIn(sourceOf(mod));

/**
 * What a person's files become when the mods in them change from one known set to another.
 * Files they never touched are taken as they are. In the others their edits keep their place,
 * and both sides must come out line for line as they were. Undefined when that isn't certain.
 */
async function keepingEdits(
  repo: Index,
  from: string,
  to: string,
  current: string,
) {
  if (from === current) return to;
  if (from === to) return current;
  const moved = await mergeIndependent(repo, from, current, to);
  const same = async (a: string, b: string, c: string, d: string) =>
    editsIn(await repo.patch(a, b)) === editsIn(await repo.patch(c, d));
  return moved &&
    (await same(from, current, to, moved)) &&
    (await same(from, to, current, moved))
    ? moved
    : undefined;
}

/**
 * The original source with a set of published mods. It depends only on the set, so every
 * order of adding and removing them gives the same files. Undefined when they can't be combined.
 */
function publishedMods(repo: Index, base: string) {
  const known = new Map<string, Promise<string | undefined>>();
  const single = new Map<string, Promise<string | undefined>>();
  const plain = (args: string[]) =>
    repo.indexed(["--literal-pathspecs", ...args]);
  const diff = (from: string, to: string, how: string[], path?: string) =>
    plain([
      "diff",
      "--no-ext-diff",
      "--no-textconv",
      "--no-renames",
      ...how,
      from,
      to,
      ...(path ? ["--", path] : []),
    ]);
  const paths = async (tree: string) =>
    (await diff(base, tree, ["--name-only", "-z"])).split("\0").filter(Boolean);
  // One file of a tree: its text, and its edits since the original.
  const file = async (tree: string, path: string) => {
    const listed = await plain(["ls-tree", tree, "--", path]);
    const [, mode, blob] = /^(100\d+) blob (\w+)/.exec(listed) ?? [];
    if (!blob) return;
    return {
      mode,
      text: await plain(["cat-file", "blob", blob]),
      diff: await diff(base, tree, ["-U0"], path),
    };
  };

  async function join(current: string, target: string) {
    const direct = await mergeChange(repo, base, current, target).catch(
      patchMismatch,
    );
    if (direct) return direct;
    const taken = await paths(current);
    let result = current;
    for (const path of await paths(target)) {
      const delta = await diff(
        base,
        target,
        ["--binary", "--full-index"],
        path,
      );
      const next = await applyTo(repo, result, delta, false, true).catch(
        patchMismatch,
      );
      if (next) {
        result = next;
        continue;
      }
      if (!taken.includes(path)) return;
      const original = await file(base, path);
      const ours = await file(current, path);
      const theirs = await file(target, path);
      if (
        !original ||
        ours?.mode !== original.mode ||
        theirs?.mode !== original.mode
      )
        return;
      const text = shareAPlace(path, original.text, ours, theirs);
      if (text === undefined) return;
      const blob = await repo.indexed(["hash-object", "-w", "--stdin"], text);
      await repo.indexed(["read-tree", result]);
      await repo.indexed([
        "update-index",
        "--cacheinfo",
        `${original.mode},${blob.trim()},${path}`,
      ]);
      result = await repo.tree();
    }
    return result;
  }

  return function together(
    sources: readonly string[],
  ): Promise<string | undefined> {
    const ordered = sources.toSorted((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    const source = ordered.pop();
    if (source === undefined) return Promise.resolve(base);
    const key = JSON.stringify([...ordered, source]);
    const found =
      known.get(key) ??
      (async () => {
        const rest = await together(ordered);
        if (!rest) return;
        const applied =
          single.get(source) ??
          applyTo(repo, base, source).catch(patchMismatch);
        single.set(source, applied);
        const alone = await applied;
        if (!alone || rest === base) return alone;
        const both = await join(rest, alone);
        // A mod that is already part of another one couldn't be removed again.
        return both === rest || both === alone ? undefined : both;
      })();
    known.set(key, found);
    return found;
  };
}

// Each receipt describes the difference between this edition with and without
// one mod. Rebase those differences whenever another mod changes their context.
export function adaptationId(target: SourceModPackage) {
  return (
    target.app +
    ":" +
    (target.app === "t3"
      ? sourceModKey(target)
      : NodeCrypto.hash("sha256", target.patch))
  );
}

export function createModComposer<App extends string>({
  reviewedBlock,
  conflict,
  extractPatchFiles,
}: {
  reviewedBlock: (kind: "no-change" | "deletion-prevented") => Error;
  conflict: (fields: {
    modId: string;
    message: string;
    cause: unknown;
  }) => Error;
  extractPatchFiles: (app: App, patch: string) => readonly string[] | undefined;
}) {
  async function composeEditorChange(
    repo: Index,
    base: string,
    saved: string,
    receipts: readonly AdaptedMod[],
    change: ReviewedChange,
    addition?: AdaptedMod,
  ) {
    if (change.operation === "undo") return adaptedChange(receipts, change);
    const mods = [...receipts];
    const patches: ReviewedChange["patches"][number][] = [];
    const together = publishedMods(repo, base);
    // The original with these mods, when each of them can be taken out again whole. An edit
    // that two mods share belongs to neither, and one a person made too must stay theirs.
    const combined = async (list: readonly AdaptedMod[]) => {
      if (!list.every((mod) => isWhole(mod))) return;
      const sources = list.map(sourceOf);
      const all = await together(sources);
      if (!all) return;
      for (const [index, mod] of list.entries()) {
        const rest = await together(sources.toSpliced(index, 1));
        if (!rest || !isWhole(mod, await repo.patch(rest, all))) return;
      }
      return all;
    };
    let before = saved;
    for (const item of change.patches) {
      change.signal.throwIfAborted();
      const { id, name } = item;
      const version = NodeCrypto.hash("sha256", item.patch);
      const old = mods.find((m) => m.id === id || m.version === version);
      const removing = change.operation === "remove";
      const updating = change.operation === "update";
      const source = item.replacement?.patch ?? item.patch;
      try {
        const others = mods.filter((mod) => mod !== old);
        const incoming = removing
          ? []
          : [{ id, patch: source, version: NodeCrypto.hash("sha256", source) }];
        const now = addition ? undefined : await combined(mods);
        const rest = now && (old ? await together(others.map(sourceOf)) : now);
        const next = rest && (await combined([...others, ...incoming]));
        // The files only depend on the set of mods in them and on the person's own edits.
        const known =
          now && rest && next && (removing || updating) === Boolean(old)
            ? await (async () => {
                const after = await keepingEdits(repo, now, next, before);
                const without =
                  after && (await keepingEdits(repo, now, rest, before));
                if (!after || !without) return;
                const own = await repo.patch(without, after);
                if (!removing && !isWhole({ id, patch: source }, own)) return;
                const lefts = new Map<AdaptedMod, string>();
                for (const mod of others) {
                  const fewer = await together(
                    [
                      ...others.filter((other) => other !== mod),
                      ...incoming,
                    ].map(sourceOf),
                  );
                  const left =
                    fewer && (await keepingEdits(repo, next, fewer, after));
                  if (!left || !isWhole(mod, await repo.patch(left, after)))
                    return;
                  lefts.set(mod, left);
                }
                return { after, without, lefts };
              })()
            : undefined;
        const refuse = (message: string) =>
          conflict({ modId: id, message, cause: undefined });
        const inseparable = () =>
          refuse("These changes cannot be separated safely.");
        const without =
          known?.without ??
          (removing || updating
            ? await applyTo(repo, before, old?.patch ?? item.patch, true)
            : before);
        const after =
          known?.after ??
          (removing
            ? without
            : addition
              ? await applyTo(repo, before, addition.patch)
              : await onBase(repo, base, without, source));
        // Taking a mod out from between others must leave their lines and the person's own.
        // Its lines can have moved since, by the person's hand or an agent's.
        if (
          removing &&
          !known &&
          others.length &&
          now &&
          next &&
          linesIn(await repo.patch(now, before)) !==
            linesIn(await repo.patch(next, after))
        )
          throw inseparable();
        const delta = await repo.patch(before, after);
        if (!delta) throw reviewedBlock("no-change");
        // Mods that share an edit, so that taking one out would take part of the other.
        if (
          !removing &&
          rest &&
          !next &&
          others.length &&
          (await combined(incoming))
        )
          throw refuse(`${name} conflicts with existing changes.`);
        if (updating && /^deleted file mode /m.test(delta))
          throw reviewedBlock("deletion-prevented");
        for (const [index, mod] of mods.entries()) {
          if (
            mod === old ||
            !mod.patch
              .match(/^diff --git .+$/gm)
              ?.some((header) => delta.includes(header + "\n"))
          )
            continue;
          const left = known?.lefts.get(mod);
          const off = await applyTo(repo, after, mod.patch, true).catch(
            patchMismatch,
          );
          if (off && (!known || off === left)) continue;
          if (left) {
            mods[index] = {
              ...mod,
              patch: await repo.patch(left, after),
              standalone: mod.standalone ?? mod.patch,
            };
            continue;
          }
          const absent = await applyTo(repo, before, mod.patch, true);
          let without = await mergeChange(repo, before, after, absent).catch(
            patchMismatch,
          );
          if (!without && addition && !addition.draftPatch && !mod.draftPatch) {
            const independent = updating
              ? await applyTo(repo, absent, old?.standalone ?? item.patch, true)
              : absent;
            without = await onBase(repo, base, independent, source);
          }
          if (!without && removing && mod.standalone)
            without = await applyTo(repo, after, mod.standalone, true);
          if (!without || without === after) throw inseparable();
          const patch = await repo.patch(without, after);
          // A mod that stays must keep all the edits it had, or removing it later leaves some.
          if (
            removing &&
            editsIn(patch) !== editsIn(mod.patch) &&
            !isWhole(mod, patch)
          )
            throw inseparable();
          mods[index] = {
            ...mod,
            patch,
            standalone: mod.standalone ?? mod.patch,
          };
        }
        if (old) mods.splice(mods.indexOf(old), 1);
        if (!removing) {
          const patch =
            without === before ? delta : await repo.patch(without, after);
          if (addition?.members) mods.push(...addition.members);
          else
            mods.push({
              id,
              patch,
              ...(addition?.draftPatch
                ? { draftPatch: addition.draftPatch }
                : {}),
              ...(patch !== source ? { standalone: source } : {}),
              version: NodeCrypto.hash("sha256", source),
            });
        }
        patches.push({
          id,
          name,
          patch: removing ? await repo.patch(after, before) : delta,
        });
        before = after;
      } catch (cause) {
        patchMismatch(cause);
        throw conflict({
          modId: id,
          message: `${name} conflicts with existing changes.`,
          cause,
        });
      }
    }
    // An update is now an exact, reversible delta against the verified edition.
    return {
      mods,
      change: {
        ...change,
        operation:
          change.operation === "update"
            ? ("install" as const)
            : change.operation,
        patches,
      },
    };
  }

  async function adaptationFor(
    target: SourceModPackage<App>,
    patch: string,
    repo: {
      indexed(args: string[], input?: string): Promise<string>;
      tree(): Promise<string>;
      savedTree(): Promise<string>;
      patch(from: string, to: string): Promise<string>;
    },
    original: string,
    saved: string,
    receipts: readonly AdaptedMod[] = [],
    selected: readonly SourceModPackage<App>[] = [target],
    removals?: readonly string[],
  ): Promise<AdaptedMod> {
    const allowed = selected.flatMap(
      (mod) => extractPatchFiles(target.app, mod.patch) ?? [],
    );
    const files = extractPatchFiles(target.app, patch);
    if (
      !files?.length ||
      files.some((file) => !allowed.includes(file)) ||
      /^deleted file mode /m.test(patch)
    ) {
      throw new Error(
        "The suggestion changes files outside this mod or deletes a file. Try again.",
      );
    }
    const id = adaptationId(target);
    const base = await repo.savedTree();
    const members: AdaptedMod[] = [];
    if (selected.length > 1) {
      if (removals?.length !== selected.length)
        throw new Error("Missing mod changes.");
      const edited = await applyTo(repo, original, patch);
      for (const [i, mod] of selected.entries()) {
        const removal = removals[i];
        if (removal === undefined) throw new Error("Missing mod changes.");
        const without = await applyTo(repo, edited, removal, true);
        const remaining = await repo.patch(original, without);
        if (!remaining || (await applyTo(repo, without, removal)) !== edited)
          throw new Error("The mods cannot be separated.");
        await adaptationFor(
          target,
          remaining,
          repo,
          original,
          saved,
          receipts,
          [{ ...target, patch }],
        );
        members.push({
          id: adaptationId(mod),
          patch: removal,
          version: NodeCrypto.hash("sha256", mod.patch),
          standalone: mod.patch,
        });
      }
    }
    const addition = { id, patch, ...(members.length && { members }) };
    if (original === saved && saved === base) return addition;
    await repo.indexed(["read-tree", original]);
    await repo.indexed(
      ["apply", "--cached", "--whitespace=nowarn", "-"],
      patch,
    );
    const edited = await repo.tree();
    const draftFiles = new Set(
      original === saved
        ? []
        : (
            await repo.indexed([
              "diff",
              "--no-renames",
              "--name-only",
              "-z",
              saved,
              original,
            ])
          ).split("\0"),
    );
    // Compare from the user's snapshot to both the saved edition and the managed
    // base. A saved customization or installed mod needs protection even with a clean draft.
    for (const path of files) {
      const removed = async (to: string) => {
        const diff = await repo.indexed([
          "--literal-pathspecs",
          "diff",
          "--no-ext-diff",
          "--no-textconv",
          "--no-renames",
          "-U0",
          original,
          to,
          "--",
          path,
        ]);
        return Array.from(
          diff.matchAll(/^@@ -(\d+)(?:,(\d+))? \+/gm),
          ([, start, count]) => ({
            start: Number(start),
            end: Number(start) + Number(count ?? 1),
          }),
        ).filter((range) => range.end > range.start);
      };
      const edits = await removed(edited);
      if (!edits.length) continue;
      for (const reference of new Set([saved, base])) {
        if (reference === original) continue;
        const managed: { start: number; end: number }[] = [];
        if (reference === base && !draftFiles.has(path)) {
          for (const mod of receipts) {
            if (
              mod.draftPatch ||
              !extractPatchFiles(target.app, mod.patch)?.includes(path)
            )
              continue;
            const without = await applyTo(repo, saved, mod.patch, true);
            managed.push(...(await removed(without)));
          }
        }
        if (
          (await removed(reference)).some((user) =>
            edits.some(
              (edit) =>
                user.start < edit.end &&
                edit.start < user.end &&
                !managed.some(
                  (range) =>
                    range.start <= Math.max(user.start, edit.start) &&
                    range.end >= Math.min(user.end, edit.end),
                ),
            ),
          )
        )
          throw new Error(
            reference === saved
              ? "This suggestion would replace part of your draft. Try again and keep your changes."
              : "This suggestion would replace saved changes. Keep your changes and try again.",
          );
      }
    }
    if (!files.some((file) => draftFiles.has(file))) return addition;
    // Only bring along local work in the mod's own files. Never publish an unrelated
    // draft. Reversal in the live checkout removes only what the agent contributed.
    const changed = (
      await repo.indexed([
        "diff",
        "--no-renames",
        "--name-only",
        "-z",
        saved,
        edited,
      ])
    )
      .split("\0")
      .filter((path) => allowed.includes(path));
    if (!changed.length) throw new Error("No changes to install.");
    await repo.indexed(["read-tree", saved]);
    await repo.indexed([
      "--literal-pathspecs",
      "restore",
      "--staged",
      "--source=" + edited,
      "--",
      ...changed,
    ]);
    const combined = await repo.patch(saved, await repo.tree());
    if (!combined || /^deleted file mode /m.test(combined))
      throw new Error("Your draft conflicts with this change.");
    for (const member of members) member.draftPatch = member.patch;
    if (members[0]) members[0].combinedDraftPatch = patch;
    return { ...addition, patch: combined, draftPatch: patch };
  }

  return { composeEditorChange, adaptationFor };
}
